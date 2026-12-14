const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const router = express.Router();


router.post("/voice/message", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { topic_id, voice_duration, message_reply_id } = req.body;
        let message_created_date = new Date();

        let fields_ok = Validator.validateFields({ topic_id, voice_duration }, res);
        if (!fields_ok) {
            return;
        }

        if (topic_id == undefined) {
            res.sendStatus(401);
            return;
        }

        if (!Validator.validateFilesInput(req, res)) {
            return;
        }

        if (FileHelper.fileExceed1G0(req.files.file)) {
            res.status(401).send({
                msg: "File too large, please make sure the size of your video is under 1Go"
            })
            return;
        }

        if (!FileHelper.is_wav_file(req.files.file)) {
            res.status(401).send({
                msg: "A voice note must be a wav audio file"
            })
            return;
        }

        let message = await DB.post_data("insert into message(message_created_date,message_reply_id,topic_id,user_id) values(:message_created_date,:message_reply_id,:topic_id,:user_id)", {
            message_created_date, message_reply_id, topic_id, user_id
        })

        let message_id = message[0];
        await create_voice(message_id, voice_duration);

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})


async function create_voice(message_id,voice_duration) {
    let voice_created_date = new Date();
    let voice_url = FileHelper.uploadFile("voices", req.files.file);
    await DB.post_data("insert into voice(voice_url,voice_duration,voice_created_date,message_id) values(:voice_url,:voice_duration,:voice_created_date,:message_id)", { voice_url, voice_duration, voice_created_date, message_id })
}

module.exports = router;