const multer = require("multer");
const path = require("path");
const fs = require("fs");

const attachedFiles = "./images/attachedFiles";

if (!fs.existsSync(attachedFiles)) {
    fs.mkdirSync(attachedFiles, { "recursive": true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        if (file.fieldname === "attachedFile") {
            cb(null, attachedFiles);
        }
        else {
            cb(new Error("Unknown field name"), false);
        }
    },
    filename: function (req, file, cb) {
        cb(null,
            file.fieldname + "_" + Date.now() + path.extname(file.originalname)
        );
    },
});

const upload = multer({
    "storage": storage,
    fileFilter: function (req, file, cb) {
        if (file.fieldname === "attachedFile") {
            if (!file.originalname.match(/\.(png|jpg|jpeg|pdf|docx|ppt|pptx)$/)) {
                return cb(new Error("only allow png, jpg, jpeg, pdf, docx, ppt, pptx format"), false);
            }
        }
        cb(null, true);
    },
});

const attachedFileData = upload.single("attachedFile");

module.exports = { attachedFileData };
