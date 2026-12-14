const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");

const Axios_Private = require("../tools/axios");
const router = express.Router();

router.patch("/facebook", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let facebook = req.body.facebook ?? "";
        if (!Validator.valid_facebook(facebook)) {
            res.status(401).send("Lien Facebook invalide!");
            return;
        }
        await DB.update_data("update teacher set facebook=:facebook where user_id=:user_id", { facebook, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.patch("/twitter", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let twitter = req.body.twitter ?? "";
        if (!Validator.valid_twitter(twitter)) {
            res.status(401).send("Lien Twitter invalide!");
            return;
        }
        await DB.update_data("update teacher set twitter=:twitter where user_id=:user_id", { twitter, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})
router.patch("/linkedin", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let linkedin = req.body.linkedin ?? "";
        if (!Validator.valid_linkedin(linkedin)) {
            res.status(401).send("Lien LinkedIn invalide!");
            return;
        }
        await DB.update_data("update teacher set linkedin=:linkedin where user_id=:user_id", { linkedin, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.patch("/instagram", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let instagram = req.body.instagram ?? "";
        if (!Validator.valid_instagram(instagram)) {
            res.status(401).send("Lien Instagram invalide!");
            return;
        }
        await DB.update_data("update teacher set instagram=:instagram where user_id=:user_id", { instagram, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.patch("/tiktok", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let tiktok = req.body.tiktok ?? "";
        if (!Validator.valid_tiktok(tiktok)) {
            res.status(401).send("Lien Tiktok invalide!");
            return;
        }
        await DB.update_data("update teacher set tiktok=:tiktok where user_id=:user_id", { tiktok, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.patch("/telegram", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let telegram = req.body.telegram ?? "";
        if (!Validator.valid_telegram(telegram)) {
            res.status(401).send("Lien Telegram invalide!");
            return;
        }
        await DB.update_data("update teacher set telegram=:telegram where user_id=:user_id", { telegram, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher socials
router.get("/socials/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let teachers = await DB.get_data("select twitter,facebook,tiktok,instagram,telegram,linkedin from teacher where user_id=:user_id", { user_id });
        res.send(teachers);
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;