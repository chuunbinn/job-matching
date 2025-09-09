// const multer = require('multer');
// const path = require('path');
// const fs = require('fs');

// // Ensure uploads directory exists
// const uploadDir = 'uploads';
// if (!fs.existsSync(uploadDir)) {
//     fs.mkdirSync(uploadDir, { recursive: true });
// }

// // Configure storage
// const storage = multer.diskStorage({
//     destination: (req, file, cb) => {
//         let folder = 'uploads/';
        
//         if (file.fieldname === 'resume') {
//             folder += 'resumes/';
//         } else if (file.fieldname === 'profileImage' || file.fieldname === 'profilePicture') {
//             folder += 'profiles/';
//         } else {
//             folder += 'documents/';
//         }
        
//         // Create folder if it doesn't exist
//         if (!fs.existsSync(folder)) {
//             fs.mkdirSync(folder, { recursive: true });
//         }
        
//         cb(null, folder);
//     },
//     filename: (req, file, cb) => {
//         const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
//         cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
//     }
// });

// // File filter
// const fileFilter = (req, file, cb) => {
//     if (file.fieldname === 'resume') {
//         const allowedTypes = /pdf|doc|docx/;
//         const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
//         const mimetype = allowedTypes.test(file.mimetype);
        
//         if (mimetype && extname) {
//             return cb(null, true);
//         } else {
//             cb(new Error('Only PDF, DOC, and DOCX files are allowed for resumes'));
//         }
//     } else if (file.fieldname === 'profileImage' || file.fieldname === 'profilePicture') {
//         const allowedTypes = /jpeg|jpg|png|gif|webp/;
//         const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
//         const mimetype = allowedTypes.test(file.mimetype);
        
//         if (mimetype && extname) {
//             return cb(null, true);
//         } else {
//             cb(new Error('Only JPEG, JPG, PNG, GIF, and WEBP files are allowed for images'));
//         }
//     } else {
//         cb(new Error('Unexpected field'));
//     }
// };

// const upload = multer({
//     storage: storage,
//     limits: {
//         fileSize: 10 * 1024 * 1024, // 10MB limit
//     },
//     fileFilter: fileFilter
// });

// const uploadDir 

// // Error handling middleware
// const handleUploadError = (error, req, res, next) => {
//     if (error instanceof multer.MulterError) {
//         if (error.code === 'LIMIT_FILE_SIZE') {
//             return res.status(400).json({
//                 success: false,
//                 message: 'File too large. Maximum size is 10MB.'
//             });
//         }
//         if (error.code === 'LIMIT_UNEXPECTED_FILE') {
//             return res.status(400).json({
//                 success: false,
//                 message: 'Unexpected field in file upload.'
//             });
//         }
//     }
    
//     if (error.message.includes('Only')) {
//         return res.status(400).json({
//             success: false,
//             message: error.message
//         });
//     }
    
//     next(error);
// };

// module.exports = upload;
// module.exports.handleUploadError = handleUploadError;