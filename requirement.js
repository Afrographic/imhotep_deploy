const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const router = express.Router();

router.post("/requirement", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let requirement_created_date = new Date();
        let { course_id, requirement_content } = req.body;
        let fields_ok = Validator.validateFields({ course_id, requirement_content }, res);
        if (!fields_ok) {
            return;
        }

        if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        requirement_content = HelperFunction.Ucase(requirement_content);
        let requirement = await DB.post_data("insert into requirement(requirement_content,requirement_created_date,course_id,user_id) values(:requirement_content,:requirement_created_date,:course_id,:user_id)", {
            requirement_content, requirement_created_date, course_id, user_id
        })

        let requirement_id = requirement[0];

        res.send({ requirement_id });
    } catch (error) {
        serverError(error, res);
    }
})

router.patch("/requirement/:requirement_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let requirement_id = req.params.requirement_id;

        if (!(await OwnerShipChecker.is_requirement_owner(requirement_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        let { requirement_content } = req.body;
        if (!Validator.validateFields({ requirement_content }, res)) {
            return;
        }

        await DB.update_data("update requirement set requirement_content=:requirement_content WHERE requirement_id=:requirement_id", { requirement_content, requirement_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.delete("/requirement/:requirement_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let requirement_id = req.params.requirement_id;

        if (!(await OwnerShipChecker.is_requirement_owner(requirement_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        await DB.delete_data("delete from requirement where requirement_id=:requirement_id", { requirement_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.get("/requirement/course/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let courses = await DB.get_data("select * from requirement where course_id = :course_id order by requirement_id DESC", { course_id });
        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;