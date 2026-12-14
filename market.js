const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const Axios_Private = require("../tools/axios");
const { Course_Controller } = require("../controllers/course_controller");
const router = express.Router();

// get market courses
router.get("/market/offset/:offset", async (req, res) => {
    try {
        let offset = parseInt(req.params.offset);
        let limit = 10;
        let courses = await DB.get_data("select context_name,user_avatar,user_username,language_name,course.* from course,language,user,context where course_is_online = 1 and course.context_id = context.context_id and course.language_id = language.language_id and course.user_id=user.user_id order by course_id DESC limit :limit offset :offset", { limit, offset });
        res.send(courses);
    } catch (error) {
        serverError(error, res); 
    }
})

// get market single course
router.get("/market_course/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let courses = await DB.get_data("select context_name,avatar_file_id,user_username,language_name,course.* from course,language,user,context where course.context_id = context.context_id and course_id=:course_id and course.user_id=user.user_id and course_is_online = 1 and course.language_id = language.language_id", { course_id });
        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})



// get teacher 5 Most recent courses
router.get("/teacher_courses/:user_id/offset/:offset/current_course/:course_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let course_id = req.params.course_id;
        let offset = parseInt(req.params.offset);
        let courses = [];
        let courses_ = await DB.get_data("select course_id from course where course.user_id=:user_id and course.course_id <> :course_id and course_is_online = 1 limit 5 offset :offset", { user_id, course_id,offset });

        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }
        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})

// get courses of a section for public disclosure
router.get("/courses/section/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
       

        let courses = [];
        let courses_ = await DB.get_data("select course_id from course where course.context_id=:context_id", { context_id })
       


        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            if (courses_res[0] == undefined) continue;
            courses.push(courses_res[0])
        }

        res.send(courses);

    } catch (error) {
        serverError(error, res);
    }
})

// get total sections of a course
router.get("/total_section/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let sections = await DB.get_data('select count(course_id) as total from section where course_id=:course_id', { course_id });
        if (sections.length > 0) {
            res.send({ total: sections[0].total });
            return;
        }
        res.send({ total: 0 })
    } catch (error) {
        serverError(error, res);
    }
});

// get videos duration of a course
router.get("/video_duration/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let videos = await DB.get_data('select video_duration from video where course_id=:course_id', { course_id });
        res.send(videos)
    } catch (error) {
        serverError(error, res);
    }
});

// get market course section
router.get("/course_sections/:course_id", async (req, res) => {
    try { 
        let course_id = req.params.course_id;
        let sections = await DB.get_data("select * from section where course_id=:course_id", { course_id });
        res.send(sections);
    } catch (error) {
        serverError(error, res);
    }
})

// get video name and duration of a section
router.get("/section_videos/:section_id", async (req, res) => {
    try {
        let section_id = req.params.section_id;
        let videos = await DB.get_data('select video_id,video_url,video_duration,video_aim,video_title from video where section_id=:section_id', { section_id });
        res.send(videos);
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher total courses
router.get("/total_courses/user/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let courses = await DB.get_data("select count(*) as total from course where user_id=:user_id and course_is_online = 1", { user_id });
        if (courses.length == 0) {
            res.send({ total: 0 });
            return;
        }
        res.send({ total: courses[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher total courses from admin
router.get("/total_courses_admin/user/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let courses = await DB.get_data("select count(*) as total from course where user_id=:user_id ", { user_id });
        if (courses.length == 0) {
            res.send({ total: 0 });
            return;
        }
        res.send({ total: courses[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher bio
router.get("/teacher_bio/user/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let users = await DB.get_data("select teacher_bio from teacher where user_id=:user_id", { user_id });
        if (users.length == 0) {
            res.sendStatus(404);
            return;
        }
        res.send({ teacher_bio: users[0].teacher_bio });

    } catch (error) {
        serverError(error, res);
    }
})

// get actif teachers
router.get("/teachers/offset/:offset", async (req, res) => {
    try {
        let offset = parseInt(req.params.offset);
        let limit = 10;
        let teachers = await DB.get_data("Select user_username,user_avatar,teacher.user_id from teacher,user where teacher.user_id=user.user_id and teacher_is_activated = 1 order by teacher_id DESC limit :limit offset :offset", { limit, offset });
        res.send(teachers);
    } catch (error) {
        serverError(error, res);
    }
});

// search teachers
router.get("/search_teacher/:token", async (req, res) => {
    try {
        let token = req.params.token;
        let teachers = await DB.get_data(`Select user_username,user_avatar,teacher.user_id from teacher,user where user_username LIKE '%${token}%' and teacher.user_id = user.user_id and  teacher_is_activated = 1`, {});
        res.send(teachers);
    } catch (error) {
        serverError(error, res);
    }
})

// get total teacher
router.get("/total_teacher", async (req, res) => {
    try {
        let total = await DB.get_data("select count(teacher_id) as total from teacher where teacher_is_activated = 1");
        if (total.length == 0) {
            res.sendStatus(401);
            return;
        }
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
});

// get total courses
router.get("/total_course", async (req, res) => {
    try {
        let total = await DB.get_data("select count(course_id) as total from course where course_is_online = 1");
        if (total.length == 0) {
            res.sendStatus(401);
            return;
        }
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
});

// search courses global
router.get("/search_courses/:item", async (req, res) => {
    try {
        let item = req.params.item;
        let offset = 0;
        let limit = 500;
        let courses = [];
        let courses_ = await DB.get_data(`select course_id from course where course_is_online = 1 and course_title LIKE '%${item}%' limit ${limit} offset ${offset} `, {});

        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
});

// search courses teacher
router.get("/search_courses/:item/user/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let item = req.params.item;
        let offset = 0;
        let limit = 500;
        let courses = [];
        let courses_ = await DB.get_data(`select course_id from course where course_is_online = 1 and course_title LIKE '%${item}%' and course.user_id=${user_id} limit ${limit} offset ${offset} `, {});

        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
});

// search courses context
router.get("/search_courses/:item/context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let item = req.params.item;
        let offset = 0;
        let limit = 500;
        let courses = [];
        let courses_ = await DB.get_data(`select course_id from course where course_is_online = 1 and course_title LIKE '%${item}%' and course.context_id=${context_id} limit ${limit} offset ${offset} `, {});

        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
});

module.exports = router;