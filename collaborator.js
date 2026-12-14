const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const router = express.Router();

// Add collaborator to a course

router.post("/collaborator", Security.authenticateToken, async (req, res) => {
    try {
        let owner_id = req.body.user_data.user_id;
        let { course_id, user_id } = req.body;

        let fields_ok = Validator.validateFields({ course_id, user_id }, res);
        if (!fields_ok) {
            return;
        }

        if (!(await (OwnerShipChecker.is_teacher(owner_id)))) {
            res.sendStatus(401);
            return;
        }

        if (!(await (OwnerShipChecker.is_teacher(user_id)))) {
            res.sendStatus(401);
            return;
        }


        if (!(await OwnerShipChecker.is_course_owner2(course_id, owner_id))) {
            res.sendStatus(401);
            return;
        }

        let collaborator_created_date = new Date();
        await DB.post_data("insert into collaborator(collaborator_created_date,course_id,teacher_id,user_id) values(:collaborator_created_date,:course_id,:teacher_id,:user_id)", { collaborator_created_date, course_id, teacher_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})


// Accept to be a collaborator
router.patch("/accept_collaboration", Security.authenticateToken, async (req, res) => {
    try {
        let teacher_id = req.body.user_data.user_id;
        let { course_id } = req.body;
        if (!Validator.validateFields({ course_id }, res)) {
            return;
        }
        await DB.update_data("update collaborator set collaborator_verified = 1 WHERE teacher_id=:teacher_id and course_id=:course_id ", {
            teacher_id, course_id
        })
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})


// Remove a collaborator from a course
router.delete("/collaborator", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { course_id, teacher_id } = req.body;

        let fields_ok = Validator.validateFields({ course_id, teacher_id }, res);
        if (!fields_ok) {
            return;
        }

        if (!(await (OwnerShipChecker.is_teacher(user_id)))) {
            res.sendStatus(401);
            return;
        }

        let teacher_id_owner = await HelperFunction.get_teacher_id(user_id);

        if (!(await OwnerShipChecker.is_course_owner(course_id, teacher_id_owner))) {
            res.sendStatus(401);
            return;
        }

        if (!(await (OwnerShipChecker.teacher_exist(teacher_id)))) {
            res.sendStatus(401);
            return;
        }

        await DB.delete_data("delete from collaborator where course_id=:course_id and teacher_id=:teacher_id", { course_id, teacher_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Get collaborators of a course
router.get("/collaborators/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let users = await DB.get_data("select user.user_id,user_username,user_avatar from user,collaborator where user.user_id = collaborator.user_id and course_id=:course_id and collaborator_verified=1", { course_id });
        res.send(users);
    } catch (error) {
        serverError(error, res);
    }
})
module.exports = router;