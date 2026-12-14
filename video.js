const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const Axios = require("../tools/axios");
const { Drive_Service } = require("../services/drive/drive");
const router = express.Router();

router.post("/video", Security.authenticateToken, async (req, res) => {
  try {
    let user_id = req.body.user_data.user_id;
    let video_created_date = new Date();
    let { video_duration, video_title, course_id, section_id } = req.body;
    let video_aim = req.body.video_aim;
    let fields_ok = Validator.validateFields(
      { video_duration, video_title, course_id, section_id },
      res,
    );

    video_title = HelperFunction.Ucase(video_title);

    let videoSaved = await DB.get_data(
      "select * from video where video_title = :video_title",
      { video_title },
    );
    console.log(videoSaved);
    if (videoSaved.length > 0) {
      return res.sendStatus(200);
    }

    if (!fields_ok) {
      return;
    }

    if (!(await OwnerShipChecker.is_section_owner(section_id, user_id))) {
      res.sendStatus(401);
      return;
    }

    if (parseInt(video_duration) == 0) {
      res.sendStatus(401);
      return;
    }

    if (!Validator.validateFilesInput(req, res)) {
      return;
    }
    if (FileHelper.isNotMp4Video(req.files.file)) {
      res.status(401).send({
        msg: "Please upload a MP4 video",
      });
      return;
    }

    if (FileHelper.fileExceed1G0(req.files.file)) {
      res.status(401).send({
        msg: "File too large, please make sure the size of your video is under 1Go",
      });
      return;
    }

    let video_url = "";
    let file = req.files.file;
    if (file != undefined) {
      let uid = HelperFunction.generate_unique_id_from_time();
      file.mv(
        `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
      );
      video_url = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
    }

    video_aim = HelperFunction.Ucase(video_aim);

    let video = await DB.post_data(
      "insert into video(video_url,video_duration,video_title,video_aim,video_created_date,course_id,section_id,user_id) values(:video_url,:video_duration,:video_title,:video_aim,:video_created_date,:course_id,:section_id,:user_id)",
      {
        video_url,
        video_duration,
        video_title,
        video_aim,
        video_created_date,
        course_id,
        section_id,
        user_id,
      },
    );

    let video_id = video[0];

    await create_forum(video_id);
    res.send({ video_id });
  } catch (error) {
    serverError(error, res);
  }
});

async function create_forum(video_id) {
  let forum_created_date = new Date();
  await DB.post_data(
    "insert into forum(video_id,forum_created_date) values(:video_id,:forum_created_date) ",
    {
      video_id,
      forum_created_date,
    },
  );
}

// upload the video
router.patch(
  "/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let video_id = req.params.video_id;

      if (!(await OwnerShipChecker.is_video_owner(video_id, user_id))) {
        res.sendStatus(401);
        return;
      }

      let file_OK = Validator.validateFilesInput(req, res);
      if (!file_OK) {
        return;
      }
      if (FileHelper.isNotMp4Video(req.files.file)) {
        res.status(401).send({
          msg: "Please upload a MP4 video",
        });
        return;
      }

      if (FileHelper.fileExceed1G0(req.files.file)) {
        res.status(401).send({
          msg: "File too large, please make sure the size of your video is under 1Go",
        });
        return;
      }

      let video_url = FileHelper.upload_private(req.files.file);

      await DB.update_data(
        "update video set video_url=:video_url where video_id=:video_id",
        { video_url, video_id },
      );
      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// Edit the title of the video
router.patch(
  "/title/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let video_id = req.params.video_id;
      let user_id = req.body.user_data.user_id;

      let { video_title } = req.body;
      let fields_ok = Validator.validateFields({ video_title }, res);
      if (!fields_ok) {
        return;
      }

      video_title = HelperFunction.Ucase(video_title);
      await DB.update_data(
        "update video set video_title=:video_title WHERE video_id=:video_id and user_id=:user_id",
        {
          video_title,
          video_id,
          user_id,
        },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// Edit the aim of the video
router.patch(
  "/aim/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let video_id = req.params.video_id;
      let user_id = req.body.user_data.user_id;

      if (!(await OwnerShipChecker.is_video_owner(video_id, user_id))) {
        res.sendStatus(401);
        return;
      }

      let video_aim = req.body.video_aim ?? "";

      video_aim = HelperFunction.Ucase(video_aim);
      await DB.update_data(
        "update video set video_aim=:video_aim WHERE video_id=:video_id",
        {
          video_aim,
          video_id,
        },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// get the videos of a section
router.get(
  "/video/section/:section_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let section_id = req.params.section_id;

      if (!(await OwnerShipChecker.is_section_owner(section_id, user_id))) {
        res.sendStatus(401);
        return;
      }

      let videos = await DB.get_data(
        "select * from video WHERE section_id=:section_id order by video_id ASC",
        {
          section_id,
        },
      );

      videos = await get_video_meta_data(videos);

      res.send(videos);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// get video meta data
async function get_video_meta_data(videos) {
  for (const video of videos) {
    let index = videos.indexOf(video);
    let total_link_response = await DB.get_data(
      `select count(link_id) as total from link where video_id = ${video.video_id} `,
      {},
    );
    let total_ressoures_response = await DB.get_data(
      `select count(file_id) as total from file where video_id = ${video.video_id} `,
      {},
    );

    videos[index].total_ressources = total_ressoures_response[0].total;
    videos[index].total_links = total_link_response[0].total;
  }

  return videos;
}

// get all the videos of a course
router.get(
  "/video/course/:course_id",
  Security.authenticateToken,
  async (req, res) => {
    // try {
    //     let user_id = req.body.user_data.user_id;
    //     let course_id = req.params.course_id;
    //     let videos = await DB.get_data("select video.*,section_name from video,section where video.course_id =:course_id and video.user_id=:user_id and video.section_id = section.section_id order by video_id DESC", { course_id, user_id });
    //     res.send(videos);
    // } catch (error) {
    //     serverError(error, res);
    // }
  },
);

// get all the videos of a section
router.get(
  "/video/section/:section_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let section_id = req.params.section_id;

      let videos = await DB.get_data(
        "select video.*,section_name from video,section where video.section_id =:section_id and video.user_id=:user_id and video.section_id = section.section_id order by video_id DESC",
        { section_id, user_id },
      );

      res.send(videos);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// replace video
router.patch(
  "/replace_video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let video_id = req.params.video_id;
      let user_id = req.body.user_data.user_id;
      let video_duration = req.body;

      if (!Validator.validateFields({ video_duration }, res)) {
        return;
      }

      if (parseInt(video_duration) == 0) {
        res.sendStatus(401);
        return;
      }

      if (!Validator.validateFilesInput(req, res)) {
        return;
      }
      if (FileHelper.isNotMp4Video(req.files.file)) {
        res.status(401).send({
          msg: "Please upload a MP4 video",
        });
        return;
      }

      if (FileHelper.fileExceed1G0(req.files.file)) {
        res.status(401).send({
          msg: "File too large, please make sure the size of your video is under 1Go",
        });
        return;
      }

      await delete_video_file(video_id);

      let video_url = FileHelper.upload_private(req.files.file);

      await DB.update_data(
        "update video set video_url=:video_url where video_id=:video_id and user_id=:user_id",
        { video_url, video_id, user_id },
      );

      res.send({ video_url });
    } catch (error) {
      serverError(error, res);
    }
  },
);

// delete video
router.delete(
  "/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let video_id = req.params.video_id;
      let token = req.body.token;

      await delete_video_file(video_id);
      await delete_video_ressources(video_id, token);

      await DB.delete_data(
        "delete from video where video_id=:video_id and user_id=:user_id",
        { video_id, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_video_file(video_id) {
  let videos = await DB.get_data(
    "select video_url from video where video_id=:video_id",
    { video_id },
  );
  if (videos.length == 0) return;
  let video_url = videos[0].video_url;
}

async function delete_video_ressources(video_id) {
  let files = await DB.get_data(
    "select file_url from file where video_id=:video_id",
    { video_id },
  );
  for (const file of files) {
  }
}

// get video forum
router.get(
  "/forum/video/:video_id",
  Security.authenticateToken,
  async (req, res) => {
    try {
      let video_id = req.params.video_id;
      let forums = await DB.get_data(
        "select * from forum where video_id=:video_id",
        { video_id },
      );
      if (forums.length == 0) {
        res.sendStatus(404);
        return;
      }
      res.send(forums[0]);
    } catch (error) {
      serverError(error, res);
    }
  },
);
module.exports = router;
