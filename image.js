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

router.post("/image/message/:message_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let message_id = req.params.message_id;

        if (!(await OwnerShipChecker.is_message_owner(message_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        if (!Validator.validateFilesInput(req, res)) {
            return;
        }

        if (!FileHelper.is_image(req.files.file)) {
            res.status(401).send({
                msg: "Please provide a valid image file!"
            })
            return;
        }

        if (FileHelper.fileExceed10M(req.files.file)) {
            res.status(401).send({
                msg: "The image size must not exceed 10M!"
            })
            return;
        }

        let image_url = FileHelper.uploadFile("images/message_images", req.files.file);
        await DB.post_data("insert into image(image_url,image_created_date,message_id) values(:image_url,:image_created_date,:message_id)", { image_url, image_created_date, message_id })

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;