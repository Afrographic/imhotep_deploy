const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { FileHelper } = require("../tools/file_helper");
const router = express.Router();

// edit course cover
router.patch("/course_cover/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        if (!Validator.validateFilesInput(req, res)) {
            return;
        }

        if (!FileHelper.is_image(req.files.file)) {
            res.status(401).send({
                msg: "Please provide a valid image file!"
            })
            return; 
        } 

        if (FileHelper.fileExceed10M(req.files.file)) {
            res.status(401).send({
                msg: "The image size must not exceed 10M!"
            })
            return;
        }

        let course_cover = FileHelper.uploadFile("images/course_covers", req.files.file);
        await DB.update_data("UPDATE course SET course_cover=:course_cover WHERE course_id=:course_id and user_id=:user_id", {
            course_cover, course_id,user_id
        })

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})
  
// Edit course title

router.patch("/course_title/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        let { course_title } = req.body;
        let field_ok = Validator.validateFields({ course_title }, res);
        if (!field_ok) {
            return;
        }

        course_title = HelperFunction.Ucase(course_title);
        await DB.update_data("update course set course_title=:course_title where course_id=:course_id and user_id=:user_id", { course_title, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Edit course subtitle

router.patch("/course_subtitle/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        let { course_subtitle } = req.body;
        let field_ok = Validator.validateFields({ course_subtitle }, res);
        if (!field_ok) {
            return;
        }

        course_subtitle = HelperFunction.Ucase(course_subtitle);
        await DB.update_data("update course set course_subtitle=:course_subtitle where course_id=:course_id and user_id=:user_id", { course_subtitle, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Edit course description

router.patch("/course_description/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;


        let { course_description } = req.body;
        let field_ok = Validator.validateFields({ course_description }, res);
        if (!field_ok) {
            return;
        }

        course_description = HelperFunction.Ucase(course_description);
        await DB.update_data("update course set course_description=:course_description where course_id=:course_id and user_id=:user_id", { course_description, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})


// Edit course price
router.patch("/course_price/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;


        let { course_price } = req.body;
        let field_ok = Validator.validateFields({ course_price }, res);
        if (!field_ok) {
            return;
        }

        if (!Validator.valid_number(course_price)) {
            res.status(401).send("The price is invalid");
            return;
        }

        if (parseInt(course_price) % 50 != 0) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update course set course_price=:course_price where course_id=:course_id and user_id=:user_id", { course_price, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Make course avalaible
router.patch("/avalaible/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
            res.sendStatus(401);
            return;
        }


        await DB.update_data("update course set course_is_online= 1 where course_id=:course_id", { course_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Make course unavalaible
router.patch("/un_avalaible/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
            res.sendStatus(401);
            return;
        }


        await DB.update_data("update course set course_is_online= 0 where course_id=:course_id", { course_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})


// Edit course language
router.patch("/language/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        let { language_id } = req.body;
        let field_ok = Validator.validateFields({ language_id }, res);
        if (!field_ok) {
            return;
        }

        if (!(await OwnerShipChecker.is_language_owner(language_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update course set language_id=:language_id where course_id=:course_id and user_id=:user_id", { language_id, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

// Edit course context
router.patch("/context/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let course_id = req.params.course_id;

        let { context_id } = req.body;
        let field_ok = Validator.validateFields({ context_id }, res);
        if (!field_ok) {
            return;
        }

        if (!(await OwnerShipChecker.is_context_owner(context_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        if ((await OwnerShipChecker.is_parent_context(context_id))) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update course set context_id=:context_id where course_id=:course_id and user_id=:user_id", { context_id, course_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})



module.exports = router;