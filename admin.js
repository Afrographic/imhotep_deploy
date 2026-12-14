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
const Axios_Private = require("../tools/axios.js");
const { User_Controller } = require("../controllers/user_controller.js");


router.get("/is_admin", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let users = await DB.get_data("select user_id from admin where user_id=:user_id", { user_id });
        res.send({ is_admin: users.length > 0 })
    } catch (error) {
        serverError(error, res);
    }
});

router.get("/admin_revenue", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let is_admin = await User_Controller.is_admin(user_id);
        if (!is_admin) {
            res.sendStatus(401);
            return;
        }
        let admins = await DB.get_data("select balance from admin where user_id = :user_id", { user_id });
        res.send({ balance: admins[0].balance });
    } catch (error) {
        serverError(error, res);
    }
})

router.get("/total_courses_sold", Security.authenticateToken, async (req, res) => {
    try {
        let is_admin = await User_Controller.is_admin(user_id);
       
        if (!is_admin) {
            res.sendStatus(401);
            return;
        }
        let total = await DB.get_data("select count(*) as total from my_course", {});
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

//get teacher total courses sold
router.get("/total_sold_course/teacher/:user_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let is_admin = await User_Controller.is_admin(user_id);
        if (!is_admin) {
            res.sendStatus(401);
            return;
        }

        let total = await DB.get_data("select count(*) as total from my_course,course where my_course.course_id=course.course_id and course.user_id = :user_id ", { user_id });
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
});

//get teacher total Revenue
router.get("/teacher_revenue/teacher/:user_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let is_admin = await User_Controller.is_admin(user_id);
        if (!is_admin) {
            res.sendStatus(401);
            return;
        }

        let teachers = await DB.get_data("select teacher_balance from teacher where user_id=:user_id", { user_id });
        if (teachers.length == 0) {
            res.sendStatus(401);
            return;
        }

        res.send({ balance: teachers[0].teacher_balance });
    } catch (error) {
        serverError(error, res);
    }
});


// ban user
router.patch("/ban", [Security.authenticateToken, Security.is_admin], async (req, res) => {
    try {
        let user_username = req.body.user_username ?? "";
        if (user_username.trim().length == 0) {
            return res.sendStatus(400);
        }
        let result = await DB.update_data("update user set user_banned = 1 where user_username=:user_username", { user_username });

        if (result[0].affectedRows == 0) {
            return res.send({ status: 401 });
        }

        res.send({ status: 200 });
    } catch (error) {
        serverError(error, res);
    }
})



module.exports = router;