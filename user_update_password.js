const express = require("express");
const { Consts } = require("../consts");
const { serverError } = require("../tools/serverError");
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const router = express.Router();
const { EmailService } = require("../tools/emailService");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { DB } = require("../db");
const Axios_Private = require("../tools/axios");
const { User_Controller } = require("../controllers/user_controller");

// Send password Reset link
router.post("/password/reset_link/:user_email", async (req, res) => {
    try {
        let user_email = req.params.user_email;
        if (!Validator.validEmail(user_email)) {
            return res.status(400).send("Email invalide!");
        }

        if (!(await has_user_with_this_email(user_email))) {
            return res.status(404).send("There is no user with this email!");
        }

        // Generate password link
        let user_data = await get_user_data(user_email);
        let token = Security.generate_password_token(user_data);
        let link = `https://imhotep.monraa.com/update_password?uid=${token}`;
        // Send password reset link via email
        EmailService.send_password_reset_link(user_data.user_username, user_email, link);

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

async function get_user_data(user_email) {
    let data = await DB.get_data("SELECT user_id,user_username FROM user WHERE user_email = :user_email", { user_email });
    return data[0];
}

async function has_user_with_this_email(user_email) {
    let res = await DB.get_data("SELECT * FROM user WHERE user_email=:user_email", { user_email });
    return res.length > 0;
}


// Change password 
router.post("/update_password", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { user_password, user_confirm_password } = req.body;
        let fields_ok = Validator.validateFields({ user_password, user_confirm_password }, res);
        if (!fields_ok) {
            return;
        }
        if (user_password != user_confirm_password) {
            res.statusCode = 400
            res.send({
                status: 400,
                msg: "The passwords don't match!"
            })
            return;
        }
        
        user_password = Security.encryptPassword(user_password)
        await DB.post_data("UPDATE user set user_password = :user_password WHERE user_id=:user_id", { user_password, user_id });
        let token = Security.generateToken({ user_id });
        res.send({
            status: 200,
            msg: "Password updated successfully!",
            token: token
        })

    } catch (error) {
        serverError(error, res);
    }
})

// Checking if the old entered password is correct
router.get("/check/password/:user_password", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let user_password = req.params.user_password;
        let password_belong_to_user = await OwnerShipChecker.password_belong_to_user(user_password, user_id);

        if (!password_belong_to_user) {
            res.statusCode = 404;
            res.send("It doesn't match");
            return;
        }

        res.send({
            status: 200,
            password_belong_to_user: password_belong_to_user
        })
    } catch (error) {
        serverError(error, res);
    }
})


// Changing the password while knowing the old one
router.patch("/change_password", Security.authenticateToken, async (req, res) => {
    try {
     

        let user_id = req.body.user_data.user_id;
        let { user_password, user_confirm_password, user_current_password } = req.body;
        let fields_ok = Validator.validateFields({ user_password, user_confirm_password, user_current_password }, res);

        if (!fields_ok) { return; }

        let axios_res = await User_Controller.check_current_password(user_id, user_password);

        if (!axios_res.correct) {
            return res.status(401).send("Votre mot de passe actuelle est incorrecte!")
        }

        if (user_password != user_confirm_password) {
            return res.status(400).send("The passwords don't match!")
        }

        user_password = Security.encryptPassword(user_password);
        await DB.update_data("UPDATE user set user_password = :user_password WHERE user_id=:user_id", { user_password, user_id });

        res.send({
            status: 200,
            msg: "Password modified successfully!"
        })

    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;