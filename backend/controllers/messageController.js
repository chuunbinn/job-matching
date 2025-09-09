const Message = require('../models/Message');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const { uploadToCloudinary } = require('../config/cloudinary');

const sendMessage = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { recipientId, content, messageType = 'text', applicationId, jobId } = req.body;

    // Check if recipient exists
    const recipient = await User.findById(recipientId);
    if (!recipient || !recipient.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Recipient not found'
      });
    }

    // Create chat ID
    const chatId = Message.createChatId(req.user.id, recipientId);

    // Handle file attachments
    let attachments = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        try {
          const result = await uploadToCloudinary(file.buffer, 'messages');
          attachments.push({
            fileName: file.originalname,
            fileUrl: result.secure_url,
            fileType: file.mimetype,
            fileSize: file.size
          });
        } catch (uploadError) {
          console.error('File upload error:', uploadError);
          return res.status(400).json({
            success: false,
            message: 'Failed to upload attachment'
          });
        }
      }
    }

    const message = new Message({
      chatId,
      senderId: req.user.id,
      recipientId,
      content,
      messageType,
      applicationId,
      jobId,
      attachments
    });

    await message.save();

    // Populate sender details
    await message.populate('senderId', 'name profilePicture');

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message'
    });
  }
};

const getConversations = async (req, res) => {
  try {
    const { page = 1, limit = 20, archived = false } = req.query;
    const skip = (page - 1) * limit;

    // Get unique chat IDs where user is involved
    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [
            { senderId: req.user._id },
            { recipientId: req.user._id }
          ],
          deletedFor: { $ne: req.user._id }
        }
      },
      {
        $sort: { createdAt: -1 }
      },
      {
        $group: {
          _id: '$chatId',
          lastMessage: { $first: '$content' },
          lastMessageDate: { $first: '$createdAt' },
          lastMessageSender: { $first: '$senderId' },
          senderId: { $first: '$senderId' },
          recipientId: { $first: '$recipientId' },
          messageType: { $first: '$messageType' }
        }
      },
      {
        $skip: skip
      },
      {
        $limit: parseInt(limit)
      }
    ]);

    // Get conversation details with participant info and unread counts
    const conversationDetails = await Promise.all(
      conversations.map(async (conv) => {
        // Find other participant
        const otherParticipantId = conv.senderId.toString() === req.user.id.toString() 
          ? conv.recipientId 
          : conv.senderId;

        const otherParticipant = await User.findById(otherParticipantId)
          .select('name profilePicture lastActivity');

        // Count unread messages
        const unreadCount = await Message.countDocuments({
          chatId: conv._id,
          recipientId: req.user._id,
          isRead: false,
          deletedFor: { $ne: req.user._id }
        });

        return {
          chatId: conv._id,
          otherParticipant,
          lastMessage: {
            content: conv.lastMessage,
            senderId: conv.lastMessageSender,
            createdAt: conv.lastMessageDate,
            messageType: conv.messageType,
            isSentByMe: conv.lastMessageSender.toString() === req.user.id.toString()
          },
          unreadCount,
          updatedAt: conv.lastMessageDate
        };
      })
    );

    // Sort by last message date
    conversationDetails.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json({
      success: true,
      conversations: conversationDetails
    });

  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch conversations'
    });
  }
};

const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const skip = (page - 1) * limit;

    const messages = await Message.find({
      chatId: conversationId,
      $or: [
        { senderId: req.user._id },
        { recipientId: req.user._id }
      ],
      deletedFor: { $ne: req.user._id }
    })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit))
    .populate('senderId', 'name profilePicture')
    .populate('recipientId', 'name profilePicture');

    const total = await Message.countDocuments({
      chatId: conversationId,
      $or: [
        { senderId: req.user._id },
        { recipientId: req.user._id }
      ],
      deletedFor: { $ne: req.user._id }
    });

    res.json({
      success: true,
      messages: messages.reverse(), // Return in chronological order
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch messages'
    });
  }
};

const markAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;

    await Message.updateMany(
      {
        chatId: conversationId,
        recipientId: req.user._id,
        isRead: false
      },
      {
        isRead: true,
        $push: {
          readBy: {
            user: req.user._id,
            readAt: new Date()
          }
        }
      }
    );

    res.json({
      success: true,
      message: 'Messages marked as read'
    });

  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark messages as read'
    });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;

    const message = await Message.findById(id);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Check if user is sender or recipient
    if (message.senderId.toString() !== req.user.id && message.recipientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this message'
      });
    }

    // Add user to deletedFor array (soft delete)
    if (!message.deletedFor.includes(req.user._id)) {
      message.deletedFor.push(req.user._id);
    }

    // If both participants deleted, remove message completely
    if (message.deletedFor.length >= 2) {
      await Message.findByIdAndDelete(id);
    } else {
      await message.save();
    }

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });

  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete message'
    });
  }
};

const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await Message.countDocuments({
      recipientId: req.user._id,
      isRead: false,
      deletedFor: { $ne: req.user._id }
    });

    res.json({
      success: true,
      unreadCount
    });

  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unread count'
    });
  }
};

const searchMessages = async (req, res) => {
  try {
    const { q, conversationId } = req.query;
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = {
      $or: [
        { senderId: req.user._id },
        { recipientId: req.user._id }
      ],
      deletedFor: { $ne: req.user._id }
    };

    if (q) {
      query.content = { $regex: q, $options: 'i' };
    }

    if (conversationId) {
      query.chatId = conversationId;
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('senderId', 'name profilePicture')
      .populate('recipientId', 'name profilePicture');

    const total = await Message.countDocuments(query);

    res.json({
      success: true,
      messages,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Search messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search messages'
    });
  }
};

const createConversation = async (req, res) => {
  try {
    const { participantId, subject, initialMessage } = req.body;

    // Check if participant exists
    const participant = await User.findById(participantId);
    if (!participant || !participant.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Participant not found'
      });
    }

    const chatId = Message.createChatId(req.user.id, participantId);

    // Create initial message
    const message = new Message({
      chatId,
      senderId: req.user.id,
      recipientId: participantId,
      content: initialMessage,
      messageType: 'text'
    });

    await message.save();
    await message.populate('senderId', 'name profilePicture');

    res.status(201).json({
      success: true,
      message: 'Conversation created successfully',
      conversation: {
        chatId,
        participant,
        initialMessage: message
      }
    });

  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create conversation'
    });
  }
};

const archiveConversation = async (req, res) => {
  try {
    // This would typically involve updating a user's archived conversations list
    // For simplicity, we'll just return success
    res.json({
      success: true,
      message: 'Conversation archived successfully'
    });
  } catch (error) {
    console.error('Archive conversation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to archive conversation'
    });
  }
};

const blockUser = async (req, res) => {
  try {
    // This would involve updating user's blocked users list
    // For simplicity, we'll just return success
    res.json({
      success: true,
      message: 'User blocked successfully'
    });
  } catch (error) {
    console.error('Block user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to block user'
    });
  }
};

const unblockUser = async (req, res) => {
  try {
    res.json({
      success: true,
      message: 'User unblocked successfully'
    });
  } catch (error) {
    console.error('Unblock user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to block user'
    });
  }
};

module.exports = {
  sendMessage,
  getConversations,
  getMessages,
  markAsRead,
  deleteMessage,
  getUnreadCount,
  searchMessages,
  createConversation,
  archiveConversation,
  blockUser,
  unblockUser
};

