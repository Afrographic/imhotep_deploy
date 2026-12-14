const express = require("express");
const router = express.Router();
const { Consts } = require("../consts.js");
const { DB } = require("../db");
const { FileHelper } = require("../tools/file_helper.js");
const { HelperFunction } = require("../tools/helper_function.js");
const { OwnerShipChecker } = require("../tools/ownership_function.js");
const { Security } = require("../tools/security.js");
const { serverError } = require("../tools/serverError.js");
const { Validator } = require("../tools/validator.js");
const sharp = require("sharp");
const { Drive_Service } = require("../services/drive/drive.js");

// create the empty or not comment row
//comment_image_size
router.post("/comment_image", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let { comment_id } = req.body;
    let comment_image_desc = req.body.comment_image_desc ?? "";
    let comment_image_created_date = new Date();

    if (!Validator.validateFields({ comment_id }, res)) {
      return;
    }

    if (!Validator.valid_image_upload(req)) {
      res.sendStatus(401);
      return;
    }

    let file_name = req.files.file.name;

    // Generate thumbnails
    let comment_image_url = "";
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      comment_image_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }

    let comment_image_low_url = comment_image_url;
    let comment_image_size = req.files.file.size;

    let image = await DB.post_data(
      "insert into comment_image(comment_image_url,comment_image_size,comment_image_low_url,comment_image_desc,comment_image_created_date,comment_id,user_id) values(:comment_image_url,:comment_image_size,:comment_image_low_url,:comment_image_desc,:comment_image_created_date,:comment_id,:user_id)",
      {
        comment_image_url,
        comment_image_size,
        comment_image_low_url,
        comment_image_desc,
        comment_image_created_date,
        comment_id,
        user_id,
      },
    );

    let image_id = image[0];

    res.send({ image_id });
  } catch (error) {
    serverError(error, res);
  }
});

//edit image description
router.patch(
  "/description/comment_image/:comment_image_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let comment_image_id = req.params.comment_image_id;
      let comment_image_desc = req.body.comment_image_desc ?? "";

      await DB.update_data(
        "update comment_image set comment_image_desc=:comment_image_desc where comment_image_id=:comment_image_id",
        { user_id, comment_image_id, comment_image_desc },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// delete image
router.delete(
  "/comment_image/:comment_image_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let comment_image_id = req.params.comment_image_id;

      await HelperFunction.delete_db_file(
        "private_files",
        "comment_image",
        "comment_image_url",
        "comment_image_id",
        comment_image_id,
      );
      await HelperFunction.delete_db_file(
        "private_files/image_thumbnails",
        "comment_image",
        "comment_image_low_url",
        "comment_image_id",
        comment_image_id,
      );

      await DB.delete_data(
        "delete from comment_image where comment_image_id=:comment_image_id and user_id=:user_id",
        { comment_image_id, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// get the images of a comment
router.get(
  "/image/comment/:comment_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let comment_id = req.params.comment_id;
      let comment_images = await DB.get_data(
        "select * from comment_image where comment_id=:comment_id order by comment_image_id DESC",
        { comment_id },
      );
      res.send(comment_images);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
