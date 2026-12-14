const express = require("express");
const router = express.Router();
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const { HelperFunction } = require("../tools/helper_function");
const { serverError } = require("../tools/serverError");
const { DB } = require("../db");
const { OwnerShipChecker } = require("../tools/ownership_function");

// Create a language
router.post("/language", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let { language_name } = req.body;
        let language_created_date = new Date();
        let field_ok = Validator.validateFields({ language_name }, res);
        if (!field_ok) {
            return;
        }
        language_name = HelperFunction.Ucase(language_name);
        await DB.post_data("INSERT INTO  language(user_id,language_name,language_created_date) VALUES(:user_id,:language_name,:language_created_date)", { user_id, language_name, language_created_date });
        res.send({
            status: 200,
            msg: "Language created successfully!"
        })

    } catch (error) {
        serverError(error, res);
    }
})



// Edit language
router.patch("/language/:language_id", Security.authenticateToken, async (req, res) => {
    try {

        let language_id = req.params.language_id;
        let user_id = req.body.user_data.user_id;

        if (!(await OwnerShipChecker.is_language_owner(language_id, user_id))) {
            res.send({
                status: 401,
                msg: "You don't have right to edit this language"
            })
            return;
        }


        let { language_name } = req.body;
        let field_ok = Validator.validateFields({ language_name }, res);
        if (!field_ok) {
            return;
        }
        await DB.update_data("UPDATE language SET language_name=:language_name WHERE language_id=:language_id", { language_id, language_name });
        res.send({
            status: 200,
            msg: "Language updated successfully!"
        })

    } catch (error) {
        serverError(error, res);
    }
})


// delete language
router.delete("/language/:language_id", Security.authenticateToken, async (req, res) => {
    try {


        let language_id = req.params.language_id;
        let user_id = req.body.user_data.user_id;

        if (!(await OwnerShipChecker.is_language_owner(language_id, user_id))) {
            res.send({
                status: 401,
                msg: "You don't have right to edit this language"
            })
            return;
        }
        await DB.delete_data("DELETE FROM language WHERE language_id = :language_id", {
            language_id
        });

        res.send({
            status: 200,
            msg: "Language deleted"
        })

    } catch (error) {
        serverError(error, res);
    }
})

// get user languages
router.get("/language/user", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let languages = await DB.get_data("SELECT * FROM language WHERE user_id=:user_id", { user_id });
        res.send(languages);
    } catch (error) {
        serverError(error, res);
    }
})

// Get the language
router.get("/language/:language_id", async (req, res) => {
    try {
        let language_id = req.params.language_id;
        let language = await DB.get_data("SELECT * FROM language WHERE language_id=:language_id", { language_id });
        res.send({
            status: 200,
            language: language
        })
    } catch (error) {
        serverError(error, res);
    }
})

// Get course of a language
router.get("/course/language/:language_id/:offset", async (req, res) => {
    try {
        let language_id = req.params.language_id;
        let offset = parseInt(req.params.offset);
        let limit = 10;
        let courses = await DB.get_data("SELECT * FROM course WHERE language_id=:language_id ORDER BY course_id DESC LIMIT :limit OFFSET :offset", { language_id, limit, offset });
        res.send({
            status: 200,
            courses: courses
        })
    } catch (error) {
        serverError(error, res);
    }
})

// counts courses of a language
router.get("/count/course/language/:language_id", async (req, res) => {
    try {
        let language_id = req.params.language_id;

        let data = await DB.get_data("SELECT count(*) as total FROM course WHERE language_id=:language_id", { language_id });
        let total_courses = data[0].total;
        res.send({ total_courses });
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;