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

router.post("/review", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { review_rating, review_content, course_id } = req.body;
        if (!Validator.validateFields({ review_rating, review_content, course_id })) {
            return;
        }
        let review_created_date = new Date();
        review_rating = parseInt(review_rating);

        if (review_rating <= 0 || review_rating > 5) {
            res.sendStatus(401);
            return;
        }

        let review = await DB.post_data("insert into review(review_rating,review_content,review_created_date,course_id,user_id) values(:review_rating,:review_content,:review_created_date,:course_id,:user_id)", { review_rating, review_content, review_created_date, course_id, user_id });

        let review_id = review[0]

        res.send({ review_id });
    } catch (error) {
        serverError(error, res);
    }
})

//udpdate review
router.patch("/review_content", Security.authenticateToken, async (req, res) => {
    try {
        let review_updated_date = new Date();
        let user_id = req.body.user_data.user_id;
        let { review_content, review_id } = req.body;
        if (!Validator.validateFields({ review_content }, res)) {
            return;
        }
        await DB.update_data("update review set review_content=:review_content,review_updated_date=:review_updated_date where review_id=:review_id and user_id=:user_id", { review_content, review_updated_date, review_id, user_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// update rating
router.patch("/review_rating", Security.authenticateToken, async (req, res) => {
    try {
        let review_updated_date = new Date();
        let user_id = req.body.user_data.user_id;
        let { review_rating, review_id } = req.body;
        if (!Validator.validateFields({ review_rating }, res)) {
            return;
        }

        review_rating = parseInt(review_rating);
        if (review_rating <= 0 || review_rating > 5) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update review set review_rating=:review_rating,review_updated_date=:review_updated_date where review_id=:review_id and user_id=:user_id", { review_rating, review_updated_date, review_id, user_id });

        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

router.delete("/review/:review_id", Security.authenticateToken, async (req, res) => {
    try {
        let review_id = req.params.review_id;
        let user_id = req.body.user_data.user_id;
        await DB.delete_data("delete from review where review_id=:review_id and user_id =:user_id", { review_id, user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;