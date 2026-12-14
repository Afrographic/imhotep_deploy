const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { FileHelper } = require("../tools/file_helper");
const { Course_Controller } = require("../controllers/course_controller");
const { Drive_Service } = require("../services/drive/drive");
const { Consts } = require("../consts");
const router = express.Router();

router.post(
  "/course",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;

      let {
        course_title,
        course_subtitle,
        course_price,
        language_id,
        context_id,
      } = req.body;
      let course_description = req.body.course_description ?? "";

      let course_created_date = new Date();
      let course_updated_date = new Date();

      if (parseInt(course_price) == 0) {
        return res.sendStatus(400);
      }

      course_title = HelperFunction.Ucase(course_title);
      course_subtitle = HelperFunction.Ucase(course_subtitle);

      

      let course_cover = "";
      let file = req.files.file;

  


      if (file != undefined) {
        let uid = HelperFunction.generate_unique_id_from_time();
        file.mv(
          `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
        );
        course_cover = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
      }

      course_price = HelperFunction.remove_all_white_space(course_price);

      await DB.post_data(
        "INSERT INTO course(course_title,course_subtitle,course_description,course_price,course_cover,course_created_date,course_updated_date,language_id,context_id,user_id) values(:course_title,:course_subtitle,:course_description,:course_price,:course_cover,:course_created_date,:course_updated_date,:language_id,:context_id,:user_id)",
        {
          course_title,
          course_subtitle,
          course_description,
          course_price,
          course_cover,
          course_created_date,
          course_updated_date,
          language_id,
          context_id,
          user_id,
        },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// check if valid teacher
async function is_valid_teacher(user_id) {
  let teachers = await DB.get_data(
    "select teacher_id from teacher where user_id=:user_id and teacher_is_activated=1",
    { user_id },
  );
  return teachers.length > 0;
}

// add course introduction
router.patch(
  "/preview_video/course/:course_id",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let course_id = req.params.course_id;

      if (!Validator.valid_file_upload(req)) {
        res.sendStatus(401);
        return;
      }

      let file = req.files.file;
      if (!FileHelper.is_mp4_video(file)) {
        req.sendStatus(401);
        return;
      }

      await delete_course_preview_video(course_id, user_id);

      let course_preview_video = "";
      if (file != undefined) {
        let uid = HelperFunction.generate_unique_id_from_time();
        file.mv(
          `./public/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`,
        );
        course_preview_video = `${Consts.backend_host}/backend_files/kheops_${uid}${HelperFunction.replace_space_with_underscore(file.name)}`;
      }

      await DB.update_data(
        "update course set course_preview_video=:course_preview_video where course_id=:course_id and user_id=:user_id",
        { course_preview_video, course_id, user_id },
      );

      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_course_preview_video(course_id, user_id) {
  let courses = await DB.get_data(
    "select course_preview_video from course where course_id=:course_id and user_id=:user_id",
    { course_id, user_id },
  );
  if (courses.length == 0) {
    return;
  }
  let course_preview_video = courses[0].course_preview_video ?? "";
  if (course_preview_video.trim().length == 0) return;
  FileHelper.delete_public_file(course_preview_video);
}

// update course
router.patch(
  "/update/course/:course_id",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let course_id = req.params.course_id;
      let user_id = req.body.user_data.user_id;
      let course_updated_date = new Date();
      await DB.update_data(
        "update course set course_updated_date=:course_updated_date where course_id=:course_id and user_id=:user_id",
        { course_updated_date, course_id, user_id },
      );
      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// deleting a course
router.delete(
  "/course/:course_id",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let course_id = req.params.course_id;

      if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
        res.sendStatus(401);
        return;
      }

      // delete course files
      await delete_course_files(course_id);
      // delete course videos
      await delete_course_videos(course_id);
      // delete course cover file
      await delete_course_cover(course_id);

      await DB.delete_data("delete from course where course_id=:course_id", {
        course_id,
      });
      res.sendStatus(200);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function delete_course_files(course_id) {
  let videos = await get_course_videos(course_id);
  let files = [];
  for (const video of videos) {
    let video_files = await DB.get_data(
      `select file_url from file where video_id=${video.video_id}`,
    );
    files = files.concat(video_files);
  }

  for (const file of files) {
  }
}

async function delete_course_videos(course_id) {
  let videos = await get_course_videos(course_id);
  for (const video of videos) {
  }
}

async function delete_course_cover(course_id) {
  let course = await DB.get_data(
    "select course_cover from course where course_id=:course_id",
    { course_id },
  );
  let course_cover = course[0].course_cover;
  if (course_cover.includes("cover")) return;
}

async function get_course_videos(course_id) {
  return await DB.get_data(
    "select video_id,video_url from video where course_id=:course_id",
    { course_id },
  );
}

router.get(
  "/course/:course_id",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let course_id = req.params.course_id;
      let user_id = req.body.user_data.user_id;
      let courses = await DB.get_data(
        "select * from course where course_id=:course_id and course.user_id = :user_id",
        { course_id, user_id },
      );
      if (courses.length > 0) {
        res.send({ course: courses[0] });
      } else {
        res.send({ course: {} });
      }
    } catch (error) {
      serverError(error, res);
    }
  },
);

// search courses teacher
router.get(
  "/search_courses_private/:item",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let user_id = req.body.user_data.user_id;
      let item = req.params.item;
      let offset = 0;
      let limit = 500;
      let courses = [];
      let courses_ = await DB.get_data(
        `select course_id from course where  course_title LIKE '%${item}%' and course.user_id=${user_id} limit ${limit} offset ${offset} `,
        {},
      );

      for (const course_ of courses_) {
        let courses_get = await get_course_item(course_.course_id);
        courses.push(courses_get[0]);
      }

      res.send(courses);
    } catch (error) {
      serverError(error, res);
    }
  },
);

router.get(
  "/teacher_courses/offset/:offset",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let offset = parseInt(req.params.offset);
      let limit = 10;
      let user_id = req.body.user_data.user_id;
      let ids = await DB.get_data(
        "select course_id from course where user_id=:user_id limit :limit offset :offset",
        { user_id, limit, offset },
      );
      let courses = [];
      for (const course_id of ids) {
        let courses_get = await get_course_item(course_id.course_id);
        courses.push(courses_get[0]);
      }
      res.send(courses);
    } catch (error) {
      serverError(error, res);
    }
  },
);

async function get_course_item(course_id) {
  let courses = await DB.get_data(
    "select user_username,user_avatar,course.*,context_name,language_name from course,user,language,context where course_id=:course_id and course.user_id = user.user_id and language.language_id=course.language_id and context.context_id=course.context_id",
    { course_id },
  );
  return courses;
}

router.get(
  "/context_courses_admin/:context_id/offset/:offset",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let context_id = req.params.context_id;
      let offset = parseInt(req.params.offset);
      let limit = 10;
      let courses_ids = await DB.get_data(
        "select course_id from course where context_id=:context_id limit :limit offset :offset",
        { context_id, limit, offset },
      );
      let courses = [];
      for (const course of courses_ids) {
        let course_get = await get_course_item(course.course_id);
        courses.push(course_get[0]);
      }
      res.send(courses);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// count total sales
router.get(
  "/total_sales/course/:course_id",
  [Security.authenticateToken, Security.valid_teacher],
  async (req, res) => {
    try {
      let course_id = req.params.course_id;
      let user_id = req.body.user_data.user_id;
      let total = await DB.get_data(
        "select count(my_course.course_id) as total from my_course,course where my_course.course_id = course.course_id and course.user_id=:user_id and course.course_id=:course_id",
        { user_id, course_id },
      );
      res.send({ total: total[0].total });
    } catch (error) {
      serverError(error, res);
    }
  },
);

// get admin single course
router.get(
  "/admin_course/:course_id",
  [
    [Security.authenticateToken, Security.valid_teacher],
    Security.valid_teacher,
  ],
  async (req, res) => {
    try {
      let course_id = req.params.course_id;
      let courses = await DB.get_data(
        "select context_name,user_avatar,user_username,language_name,course.* from course,language,user,context where course.context_id = context.context_id and course_id=:course_id and course.user_id=user.user_id  and course.language_id = language.language_id",
        { course_id },
      );
      res.send(courses);
    } catch (error) {
      serverError(error, res);
    }
  },
);

// get courses of a section
router.get(
  "/admin_courses/section/:context_id",
  [
    [Security.authenticateToken, Security.valid_teacher],
    Security.valid_teacher,
  ],
  async (req, res) => {
    try {
      let context_id = req.params.context_id;
      let courses = [];
      let courses_ = await DB.get_data(
        "select course_id from course where course.context_id=:context_id",
        { context_id },
      );
      for (const course_ of courses_) {
        let courses_res = await Course_Controller.get_admin_course(
          course_.course_id,
        );
        courses.push(courses_res[0]);
      }
      res.send(courses);
    } catch (error) {
      serverError(error, res);
    }
  },
);

module.exports = router;
