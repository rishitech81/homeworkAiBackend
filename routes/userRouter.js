const express = require("express");
const router = express.Router();

const jwtAuthentication = require("../middleware/jwtAuth");

const userController = require("../controllers/userController");

module.exports = () => {
    router.post("/registration", userController?.registration);
    router.post("/login", userController?.adminLogin);
    router.post("/user-login", userController?.userLogin);
    router.get("/get-all", jwtAuthentication?.jwtAuth, userController?.getAll);
    router.get("/get", jwtAuthentication?.jwtAuth, userController?.get);
    router.put("/update", jwtAuthentication?.jwtAuth, userController?.update);
    router.put("/update-password", jwtAuthentication?.jwtAuth, userController?.updatePassword);
    router.post("/forget-password", userController?.forgetPassword);
    router.post("/resend-otp", userController?.resendOtp);
    router.post("/resend-login-otp", userController?.resendLoginOtp);
    router.post("/verify-otp", userController?.matchOtp);
    router.put("/change-password", userController?.changePassword);
    router.post("/refresh-login", userController?.refreshLogin);
    router.put("/update-status", jwtAuthentication?.jwtAuth, userController?.updateActiveStatus);
    router.get("/download", jwtAuthentication?.jwtAuth, userController?.downloadUserDetails);
    router.get("/get-details", jwtAuthentication?.jwtAuth, userController?.getDetails);
    router.delete("/delete", userController?.deleteUser);

    return router;
}