const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");
const userController = require("../controllers/userController");
const upload = require("../middleware/image");

module.exports = () => {
    router.post("/name", userController?.isExistName);

    router.post("/registration", userController?.registration);

    router.post("/login", userController?.adminLogin);
    router.get("/get-all", jwtAuthentication?.jwtAuth, userController?.getAll);

    router.get("/get", jwtAuthentication?.jwtAuth, userController?.get);

    router.put("/update-profile-picture", jwtAuthentication?.jwtAuth, upload?.profilePicData, userController?.updateProfilePic);
    router.put("/update", jwtAuthentication?.jwtAuth, userController?.update);
    router.put("/update-password", jwtAuthentication?.jwtAuth, userController?.updatePassword);

    router.post("/forget-password", userController?.forgetPassword);
    router.post("/resend-otp", userController?.resendOtp);

    router.post("/user-login", userController?.userLogin);
    router.post("/verify-login-otp", userController?.matchLoginOtp);
    router.post("/resend-login-otp", userController?.resendLoginOtp);

    router.post("/forget-user-password", userController?.forgetUserPassword);
    router.post("/resend-forget-password-otp", userController?.resendForgetPasswordOtp);

    router.post("/verify-otp", userController?.matchOtp);

    router.put("/change-password", userController?.changePassword);
    router.post("/refresh-login", userController?.refreshLogin);
    router.put("/update-status", jwtAuthentication?.jwtAuth, userController?.updateActiveStatus);
    router.get("/download", jwtAuthentication?.jwtAuth, userController?.downloadUserDetails);
    router.get("/get-details", jwtAuthentication?.jwtAuth, userController?.getDetails);
    router.get("/details", jwtAuthentication?.jwtAuth, userController?.getUserDetails);
    router.delete("/delete", jwtAuthentication?.jwtAuth, userController?.deleteUser);

    router.get("/profile-completion", jwtAuthentication?.jwtAuth, userController?.getProfileCompletion);
    router.get("/count-users", jwtAuthentication?.jwtAuth, userController?.countUsersByDate);
    router.get("/dashboard/count", jwtAuthentication?.jwtAuth, userController?.countApi);
    return router;
}