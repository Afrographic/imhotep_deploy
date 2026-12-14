const express = require("express");
const router = express.Router();
const { Consts } = require("../consts.js");
const { DB } = require("../db");
const { FileHelper } = require("../tools/file_helper.js");
const { HelperFunction } = require("../tools/helper_function.js");
const { Security } = require("../tools/security.js");
const { serverError } = require("../tools/serverError.js");
const { Validator } = require("../tools/validator.js");
const { Drive_Service } = require("../services/drive/drive.js");

router.post("/comment_audio", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let comment_audio_created_date = new Date();
    let { comment_id, comment_audio_duration } = req.body;
    if (
      !Validator.validateFields({ comment_id, comment_audio_duration }, res)
    ) {
      return;
    }

    if (!Validator.valid_voice_upload(req)) {
      res.sendStatus(401);
      return;
    }

    let comment_audio_size = req.files.file.size;

    let comment_audio_url = "";
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      comment_audio_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }


    let comment_audio = await DB.post_data(
      "insert into comment_audio(comment_audio_size,comment_audio_duration,comment_audio_url,comment_audio_created_date,comment_id,user_id) values(:comment_audio_size,:comment_audio_duration,:comment_audio_url,:comment_audio_created_date,:comment_id,:user_id)",
      {
        comment_audio_size,
        comment_audio_duration,
        comment_audio_url,
        comment_audio_created_date,
        comment_id,
        user_id,
      },
    );

    let comment_audio_id = comment_audio[0];

    res.send({ comment_audio_id });
  } catch (error) {
    serverError(error, res);
  }
});

router.delete(
  "/comment_audio/:comment_audio_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let comment_audio_id = req.params.comment_audio_id;

      await HelperFunction.delete_db_file(
        "private/files",
        "comment_audio",
        "comment_audio_url",
        "comment_audio_id",
        comment_audio_id,
      );

      await DB.post_data(
        "delete from comment_audio where comment_audio_id=:comment_audio_id and user_id=:user_id",
        { comment_audio_id, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

router.get(
  "/comment_audio/:comment_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let comment_id = req.params.comment_id;
      let comment_audios = await DB.get_data(
        "select * from comment_audio where comment_id=:comment_id",
        { comment_id },
      );
      res.send(comment_audios);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
