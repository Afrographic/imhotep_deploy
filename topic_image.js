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
const { Drive_Service } = require("../services/drive/drive.js");
const sharp = require("sharp");

// create the empty or not topic row
//topic_image_size
router.post("/topic_image", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let { topic_id } = req.body;
    let topic_image_desc = req.body.topic_image_desc ?? "";
    let topic_image_created_date = new Date();

    if (!Validator.validateFields({ topic_id }, res)) {
      return;
    }

    if (!Validator.valid_image_upload(req)) {
      res.sendStatus(401);
      return;
    }

    let file_name = req.files.file.name;

    // Generate thumbnails
    let topic_image_url = "";
    let file = req.files.file;
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      topic_image_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }

    let topic_image_low_url = topic_image_url;
    let topic_image_size = req.files.file.size;

    let topic_image = await DB.post_data(
      "insert into topic_image(topic_image_url,topic_image_size,topic_image_low_url,topic_image_desc,topic_image_created_date,topic_id,user_id) values(:topic_image_url,:topic_image_size,:topic_image_low_url,:topic_image_desc,:topic_image_created_date,:topic_id,:user_id)",
      {
        topic_image_url,
        topic_image_size,
        topic_image_low_url,
        topic_image_desc,
        topic_image_created_date,
        topic_id,
        user_id,
      },
    );

    let topic_image_id = topic_image[0];

    res.send({ topic_image_id });
  } catch (error) {
    serverError(error, res);
  }
});

//edit image description
router.patch(
  "/description/topic_image/:topic_image_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let topic_image_id = req.params.topic_image_id;
      let topic_image_desc = req.body.topic_image_desc ?? "";

      await DB.update_data(
        "update topic_image set topic_image_desc=:topic_image_desc where topic_image_id=:topic_image_id and user_id=:user_id",
        { topic_image_id, topic_image_desc, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// delete image
router.delete(
  "/topic_image/:topic_image_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let topic_image_id = req.params.topic_image_id;

      await delete_topic_image_file(topic_image_id);
      await DB.delete_data(
        "delete from topic_image where topic_image_id=:topic_image_id and user_id=:user_id",
        { topic_image_id, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_topic_image_file(topic_image_id) {
  let images = await DB.get_data(
    "select * from topic_image where topic_image_id=:topic_image_id",
    { topic_image_id },
  );
  let url = images[0].topic_image_low_url;
  FileHelper.remove_file(`private_files/image_thumbnails/${url}`);
  FileHelper.remove_file(`private_files/${url}`);
}

// get the images of a topic
router.get(
  "/topic_image/:topic_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let topic_id = req.params.topic_id;
      let topic_images = await DB.get_data(
        "select * from topic_image where topic_id=:topic_id",
        { topic_id },
      );
      res.send(topic_images);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
