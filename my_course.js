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
const { EmailService } = require("../tools/emailService.js");
const Axios_Private = require("../tools/axios.js");
const { Course_Controller } = require("../controllers/course_controller.js");

const ADMIN_ID = 5;
const ADMIN_EMAIL = "bruneltesse@gmail.com";
const ADMIN_USER_NAME = "Afrographix";

router.post("/my_course", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let my_course_created_date = new Date();
        let { payment_id, course_id } = req.body;

        if (!Validator.validateFields({ payment_id, course_id }, res)) {
            return;
        }

        if (!(await OwnerShipChecker.check("payment", payment_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        let user_address = await get_user_address(user_id);
        if (user_address.trim().length == 0) {
            res.sendStatus(401);
            return;
        }


        // check if payment is confirmed
        let payment = await Axios_Private.get_external(`${Consts.WALLET_URL}/api/confirm_payment/${payment_id}/${user_address}`);

        if (!payment.confirmed) {
            res.send({ status: 401, msg: "Payment non confirme!" });
            return;
        }

        // check if payment id is valid
        if (!(await payment_used(payment_id))) {
            res.sendStatus(401);
            return;
        }

        // get course price
        let course = await get_course_data(course_id);
        let course_price_half = course.course_price / 2;
        let teacher_data = await get_course_teacher_data(course_id);
        let teacher_id = teacher_data.user_id;

        // Increment Teacher Balance
        await DB.update_data("update teacher set teacher_balance = teacher_balance + :course_price_half where user_id=:teacher_id", { course_price_half, teacher_id });

        // Increment Imhotep Balance
        await DB.update_data("update admin set balance = balance + :course_price_half where user_id=:ADMIN_ID", { course_price_half, ADMIN_ID });

        // Notify teacher
        EmailService.send_new_sale_notif(teacher_data.user_username, teacher_data.user_email, course.course_title);

        // Notify Imhotep
        EmailService.send_new_sale_notif(ADMIN_USER_NAME, ADMIN_EMAIL, course.course_title);

        await DB.post_data("insert into my_course(my_course_created_date,user_id,course_id) values(:my_course_created_date,:user_id,:course_id)", { my_course_created_date, user_id, course_id });

        await DB.update_data("update payment set used = 1 where payment_id=:payment_id", { payment_id });

        res.send({ status: 200 });

    } catch (error) {
        serverError(error, res);
    }
})

async function get_user_address(user_id) {
    let users = await DB.get_data("select user_address from user where user_id=:user_id", { user_id });
    if (users.length > 0) {
        if (users[0].user_address.trim().length > 0) {
            return users[0].user_address;
        }
        return ""
    }
    return "";
}
async function get_course_teacher_data(course_id) {
    let users = await DB.get_data("select user.user_id,user.user_username,user.user_email from course,user where course_id=:course_id and course.user_id = user.user_id", { course_id });
    return users[0];
}

async function get_course_data(course_id) {
    let courses = await DB.get_data("select course_price,course_title from course where course_id=:course_id", { course_id });
    return courses[0];
}

async function payment_used(payment_id) {
    let payments = await DB.get_data("select * from payment where payment_id=:payment_id", { payment_id });
    if (payments.length == 0) {
        return false;
    }
    return payments[0].used == 0;
}

// check if have course
router.get("/have_course/:course_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;
        let courses = await DB.get_data("select user_id from my_course where course_id=:course_id and user_id=:user_id", { user_id, course_id });
        res.send({ have_course: courses.length > 0 })
    } catch (error) {
        serverError(error, res);
    }
})

// get students bought courses
router.get("/my_course", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let courses_ = await DB.get_data("select * from my_course where user_id=:user_id", { user_id });
        let courses = [];
        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            course_.course = courses_res[0];
            courses.push(course_);
        }

        res.send(courses);

    } catch (error) {
        serverError(error, res);
    }
})

// Mark course as over
router.patch("/over_course/:course_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;
        let over_date = new Date();
        await DB.update_data("update my_course set over = 1 , over_date=:over_date where user_id=:user_id and course_id=:course_id", { over_date, user_id, course_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// Get ongoing courses
router.get("/on_going", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let courses_ = await DB.get_data("select course_id from my_course where user_id=:user_id and over = 0", { user_id });
        let courses = [];
        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})

// get over courses
router.get("/over", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let courses_ = await DB.get_data("select course_id from my_course where user_id=:user_id and over = 1", { user_id });
        let courses = [];
        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
});

// get total bought courses
router.get("/total_bought", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let result = await DB.get_data("select count(course_id) as total from my_course where user_id=:user_id", { user_id });
        res.send({ total: result[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get total finished courses
router.get("/total_over", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let result = await DB.get_data("select count(course_id) as total from my_course where user_id=:user_id and over = 1", { user_id });
        res.send({ total: result[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get total ongoing courses
router.get("/total_ongoing", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let result = await DB.get_data("select count(course_id) as total from my_course where user_id=:user_id and over = 0", { user_id });
        res.send({ total: result[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;