const multer = require("multer");
const path = require("path");
const fs = require("fs");

const attachedFiles = "./images/attachedFiles";
const profilePic = "./images/profilePic";
const dynamicImage = "./images/dynamicImage";

if (!fs.existsSync(dynamicImage)) {
    fs.mkdirSync(dynamicImage, { "recursive": true });
}

if (!fs.existsSync(attachedFiles)) {
    fs.mkdirSync(attachedFiles, { "recursive": true });
}

if (!fs.existsSync(profilePic)) {
    fs.mkdirSync(profilePic, { "recursive": true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        if (file.fieldname === "attachedFile") {
            cb(null, attachedFiles);
        } else if (file.fieldname === "profilePic") {
            cb(null, profilePic);
        }
        else if (file.fieldname === "lightImage") {
            cb(null, dynamicImage);
        }
        else if (file.fieldname === "darkImage") {
            cb(null, dynamicImage);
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
            if (!file.originalname.match(/\.(png|jpg|jpeg|pdf|docx|ppt|pptx|mp4|mpeg|mpga|webm|mp3|wav|m4a|ogg|xlsx|csv)$/)) {
                return cb(new Error("only allow png, jpg, jpeg, pdf, docx, ppt, pptx, mp4, mpeg, mpga, webm, mp3, wav, m4a, ogg, xlsx, csv format"), false);
            }
        } else if (file.fieldname === "profilePic") {
            if (!file.originalname.match(/\.(png|jpg|jpeg)$/)) {
                return cb(new Error("only allow png, jpg, jpeg format"), false);
            }
        }
        else if (file.fieldname === "lightImage") {
            if (!file.originalname.match(/\.(png|jpg|jpeg)$/)) {
                return cb(new Error("only allow png, jpg, jpeg format"), false);
            }
        }
        else if (file.fieldname === "darkImage") {
            if (!file.originalname.match(/\.(png|jpg|jpeg)$/)) {
                return cb(new Error("only allow png, jpg, jpeg format"), false);
            }
        }
        cb(null, true);
    },
});

const attachedFileData = upload.single("attachedFile");
const profilePicData = upload.single("profilePic");
const dynamicImageData = upload.fields([
    { name: "lightImage", maxCount: 1 },
    { name: "darkImage", maxCount: 1 }
]);
module.exports = { attachedFileData, profilePicData, dynamicImageData };
