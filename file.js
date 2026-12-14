const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const { Drive_Service } = require("../services/drive/drive");
const router = express.Router();

router.post("/file", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let file_created_date = new Date();
    let { video_id } = req.body;

    let file_OK = Validator.validateFilesInput(req, res);
    if (!file_OK) {
      return;
    }

    if (!Validator.validateFields({ video_id }, res)) {
      return;
    }

    if (!(await OwnerShipChecker.is_video_owner(video_id, user_id))) {
      res.sendStatus(401);
      return;
    }



    let file_url = "";
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      file_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }


    await DB.post_data(
      "insert into file(file_name,file_size,file_url,file_created_date,video_id,user_id) values(:file_name,:file_size,:file_url,:file_created_date,:video_id,:user_id)",
      {
        file_name,
        file_size,
        file_url,
        file_created_date,
        video_id,
        user_id,
      },
    );

    res.sendStatus(200);
  } catch (error) {
    serverError(error, res);
  }
});

// delete a file
router.delete(
  "/file/:file_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let file_id = req.params.file_id;
      let user_id = req.body.user_data.user_id;

      await delete_file(file_id);

      await DB.delete_data(
        "delete from file where file_id=:file_id and user_id=:user_id",
        { file_id, user_id },
      );
      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_file(file_id) {
  let files = await DB.get_data(
    "select file_url from file where file_id=:file_id",
    { file_id },
  );
  if (files.length == 0) return;
  let file_url = files[0].file_url;

}

// get files of a video
router.get(
  "/files/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let video_id = req.params.video_id;
      let user_id = req.body.user_data.user_id;

      if (!(await OwnerShipChecker.is_video_owner(video_id, user_id))) {
        res.sendStatus(401);
        return;
      }

      let files = await DB.get_data(
        "select * FROM file where video_id=:video_id order by file_id DESC",
        { video_id },
      );
      res.send(files);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
