const express = require("express");
const { Consts } = require("../consts");
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { FileHelper } = require("../tools/file_helper");
const { HelperFunction } = require("../tools/helper_function");
const { serverError } = require("../tools/serverError");
const { DB } = require("../db");
const { Drive_Service } = require("../services/drive/drive");
const sharp = require("sharp");
const router = express.Router();

// edit profile picture
router.patch("/user_avatar", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    if (!Validator.valid_image_upload(req)) {
      res.sendStatus(400);
      return;
    }

    delete_user_old_profile(user_id);
    let file_name = req.files.file.name;
    let raw_buffer = req.files.file.data;

    // Compress profile picture
    let file = req.files.file;
    // Generate thumbnails
    let avatar_file_id = "";
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      avatar_file_id = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }

    await DB.update_data(
      "update user set avatar_file_id=:avatar_file_id where user_id=:user_id",
      { avatar_file_id, user_id },
    );

    res.sendStatus(200);
  } catch (error) {
    serverError(error, res);
  }
});

async function delete_user_old_profile(user_id) {
  let users = await DB.get_data(
    "select avatar_file_id from user where user_id=:user_id",
    { user_id },
  );
  if (users.length == 0) return;
  let avatar_file_id = users[0].avatar_file_id;
  if (avatar_file_id == Consts.avatar_file_id) return;

}

router.patch(
  "/user/user_username",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let { user_username } = req.body;
      let field_ok = Validator.validateFields({ user_username }, res);
      if (!field_ok) {
        return;
      }
      user_username = user_username.trim();
      let user_id = req.body.user_data.user_id;
      await DB.update_data(
        "update user set user_username=:user_username where user_id=:user_id",
        {
          user_username,
          user_id,
        },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

router.patch(
  "/user/user_email",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let { user_email } = req.body;
      let field_ok = Validator.validateFields({ user_email }, res);
      if (!field_ok) {
        return;
      }
      user_email = user_email.trim();
      let user_id = req.body.user_data.user_id;

      await DB.update_data(
        "update user set user_email=:user_email where user_id=:user_id",
        {
          user_email,
          user_id,
        },
      );

      await desactivate_user_account(user_id);
      await generate_new_activation_code(user_id);
      res.send({
        status: 200,
        msg: "Email Updated successfully",
        user_email: user_email,
      });
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function desactivate_user_account(user_id) {
  await DB.update_data(
    "update user set user_account_activated = null WHERE user_id=:user_id",
    { user_id },
  );
}
async function generate_new_activation_code(user_id) {
  let user_activation_code = HelperFunction.generate_activation_code();
  await DB.update_data(
    "update user set user_activation_code = :user_activation_code WHERE user_id=:user_id",
    { user_activation_code, user_id },
  );
}

module.exports = router;
