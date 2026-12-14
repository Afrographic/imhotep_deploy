const express = require("express");
const { Consts } = require("../consts");
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { FileHelper } = require("../tools/file_helper");
const { HelperFunction } = require("../tools/helper_function");
const { serverError } = require("../tools/serverError");
const router = express.Router();
const jwt = require("jsonwebtoken");
const { DB } = require("../db");
const Axios_Private = require("../tools/axios");
const { User_Controller } = require("../controllers/user_controller");

/*
Testing user
email:love@gmail.com
pass:1234

Token
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozLCJpYXQiOjE2Njk5NzU1NTUsImV4cCI6MTcwMTUxMTU1NX0.7fp2Apv9SlqN07dqWJ4LHFG61iLeVuWgZFPGX3xBZjU
*/

// Check username uniqueness
router.get("/user/user_username/:user_username", async (req, res) => {
    try {
        req.params.user_username = req.params.user_username ?? "";
        let user_username = HelperFunction.Ucase(req.params.user_username).trim()
        let reply = await DB.get_data("SELECT * FROM user WHERE user_username =:user_username", { user_username });
        res.send({
            status: 200,
            already_taken: reply.length > 0
        })
    } catch (error) {
        serverError(error, res);
    }
})

// check email uniqueness
router.get("/user/user_email/:user_email", async (req, res) => {
    try {
        req.params.user_email = req.params.user_email ?? "";
        let user_email = req.params.user_email.trim();
        let reply = await DB.get_data("SELECT * FROM user WHERE user_email =:user_email", { user_email });
        res.send({
            status: 200,
            already_taken: reply.length > 0
        })
    } catch (error) {
        serverError(error, res);
    }
})

router.post("/user", async (req, res) => {
    try {
        let { user_email, user_password, user_confirm_password, user_username } = req.body;
        let allFieldsOk = Validator.validateFields({ user_email, user_password, user_confirm_password, user_username }, res);
        if (!allFieldsOk) {
            return;
        }
        if (user_password != user_confirm_password) {
            res.status(401).send("Les mots de passe  ne correspondent pas!");
            return;
        }
        let user_date_created = new Date();
        user_password = Security.encryptPassword(user_password);
        user_username = HelperFunction.Ucase(user_username);
        let avatar_file_id = Consts.avatar_file_id;

        let user = await DB.post_data("INSERT INTO user(user_email,user_password,user_username,avatar_file_id,user_date_created) VALUES(:user_email,:user_password,:user_username,:avatar_file_id,:user_date_created)", { user_email, user_password, user_username, avatar_file_id, user_date_created })

        let user_id = user[0];

        // token 
        let token = Security.generateToken({ user_id });

        res.send({ token })

    } catch (error) {
        serverError(error, res);
    }
})



router.post("/login", async (req, res) => {
    try {
        let { user_email, user_username, user_password } = req.body;
        let fieldsOK = Validator.validateFields({ user_password }, res);
        if (!fieldsOK) {
            return;
        }
        user_email = user_email ?? "";
        user_username = user_username ?? "";
        user_username = user_username;
        user_password = Security.encryptPassword(user_password);
        let user = await DB.get_data("SELECT user_id FROM user WHERE  user_password=:user_password AND (user_email=:user_email OR user_username=:user_username)", {
            user_password, user_email, user_username
        })

        if (user.length == 0) {
            res.statusCode = 404;
            res.status(404).send("Cet utilisateur n'existe pas!")
            return;
        }

        let token = Security.generateToken(user[0]);
        res.send({ token })

    } catch (error) {
        serverError(error, res);
    }
})


// authenticate user token
router.get("/user/token/:token", async (req, res) => {
    try {
        let token = req.params.token;
        jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, async (err, user_data) => {
            if (err) return res.sendStatus(403);
            req.body.user_data = user_data;
            let user_exist = await User_Controller.user_exist(user_data.user_id);
            if (!user_exist) return res.sendStatus(403);
            res.send({
                status: 200,
                user_id: user_data.user_id
            })
        })
    } catch (error) {
        serverError(error, res);
    }
})

// Get user data
router.get("/user", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let user_data = await DB.get_data("SELECT user_id,user_username,user_email,avatar_file_id,user_account_activated,user_date_created,context_id FROM user WHERE user_id=:user_id", { user_id });
        res.send(user_data[0])
    } catch (error) {
        serverError(error, res);
    }
})


// get user data for course
router.get("/teacher/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let users = await DB.get_data("select avatar_file_id,user_username from user where user_id=:user_id", { user_id });
        res.send(users);
    } catch (error) {
        serverError(error, res);
    }
})

//update user wallet address
router.post("/wallet_address", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { user_address } = req.body;
        if (!Validator.validateFields({ user_address }, res)) {
            return;
        }
        let wallet_exist = await Axios_Private.get_external(`${Consts.WALLET_URL}/api/valid_wallet/` + user_address);
        if (!wallet_exist) {
            res.sendStatus(404);
            return;
        }
        
        await DB.update_data("update user set user_address=:user_address where user_id=:user_id", { user_address, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// check for user password
router.get("/check_current_password/:user_password", Security.authenticateToken, async (req, res) => {
    try {
      
        let user_password = req.params.user_password ?? "";

        let user_id = req.body.user_data.user_id;

        if (user_password.trim().length == 0) {
            return res.send({ correct: false });
        }

        user_password = Security.encryptPassword(user_password);
        let users = await DB.get_data('select user_id from user where user_id=:user_id and user_password=:user_password', { user_id, user_password });

        res.send({correct:users.length>0})

    } catch (error) {
        serverError(error, res);
    }
})




module.exports = router;