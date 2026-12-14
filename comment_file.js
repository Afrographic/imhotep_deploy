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

router.post("/comment_file", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let comment_file_created_date = new Date();
    let { comment_id } = req.body;

    let comment_file_OK = Validator.validateFilesInput(req, res);
    if (!comment_file_OK) {
      return;
    }

    if (!Validator.validateFields({ comment_id }, res)) {
      return;
    }

    if (!(await OwnerShipChecker.check("comment", comment_id, user_id))) {
      res.sendStatus(401);
      return;
    }

    if (FileHelper.fileExceed1G0(req.files.file)) {
      res.status(401).send({
        msg: "File too large, must be < 1Go",
      });
      return;
    }

    let comment_file_name = req.files.file.name;
    let comment_file_size = req.files.file.size;

    let comment_file_url = "";
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      comment_file_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }

    let file = await DB.post_data(
      "insert into comment_file(comment_file_name,comment_file_size,comment_file_url,comment_file_created_date,comment_id,user_id) values(:comment_file_name,:comment_file_size,:comment_file_url,:comment_file_created_date,:comment_id,:user_id)",
      {
        comment_file_name,
        comment_file_size,
        comment_file_url,
        comment_file_created_date,
        comment_id,
        user_id,
      },
    );

    let file_id = file[0];

    res.send({ file_id });
  } catch (error) {
    serverError(error, res);
  }
});

// delete a comment_file
router.delete(
  "/comment_file/:comment_file_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let comment_file_id = req.params.comment_file_id;
      let user_id = req.body.user_data.user_id;

      await delete_comment_file(comment_file_id);

      await DB.delete_data(
        "delete from comment_file where comment_file_id=:comment_file_id and user_id=:user_id",
        { comment_file_id, user_id },
      );
      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_comment_file(comment_file_id) {
  let comment_files = await DB.get_data(
    "select comment_file_url  from comment_file where comment_file_id=:comment_file_id",
    { comment_file_id },
  );
  if (comment_files.length == 0) return;
  let comment_file_url = comment_files[0].comment_file_url;
}

// get comment_files of a comment
router.get(
  "/comment_files/:comment_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let comment_id = req.params.comment_id;
      let comment_files = await DB.get_data(
        "select * FROM comment_file where comment_id=:comment_id order by comment_file_id DESC",
        { comment_id },
      );
      res.send(comment_files);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
