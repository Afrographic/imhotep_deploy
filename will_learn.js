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

router.post("/will_learn", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let will_learn_created_date = new Date();
        let { course_id, will_learn_content } = req.body;
        let fields_ok = Validator.validateFields({ course_id, will_learn_content }, res);
        if (!fields_ok) {
            return;
        }

        if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        will_learn_content = HelperFunction.Ucase(will_learn_content);
        let will_learn = await DB.post_data("insert into will_learn(will_learn_content,will_learn_created_date,course_id,user_id) values(:will_learn_content,:will_learn_created_date,:course_id,:user_id)", {
            will_learn_content, will_learn_created_date, course_id, user_id
        })

        let will_learn_id = will_learn[0];

        res.send({ will_learn_id });
    } catch (error) {  
        serverError(error, res);
    }
})

router.patch("/will_learn/:will_learn_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let will_learn_id = req.params.will_learn_id;

        if (!(await OwnerShipChecker.is_will_learn_owner(will_learn_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        let { will_learn_content } = req.body;
        if (!Validator.validateFields({ will_learn_content }, res)) {
            return;
        }

        await DB.update_data(`update will_learn set will_learn_content=:will_learn_content WHERE will_learn_id=${will_learn_id}`, { will_learn_content });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.delete("/will_learn/:will_learn_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let will_learn_id = req.params.will_learn_id;

        if (!(await OwnerShipChecker.is_will_learn_owner(will_learn_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        await DB.delete_data("delete from will_learn where will_learn_id=:will_learn_id", { will_learn_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

router.get("/will_learn/course/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let courses = await DB.get_data("select * from will_learn where course_id = :course_id order by will_learn_id DESC", { course_id });
        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;