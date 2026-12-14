const express = require("express");
const { DB } = require("../db");
const { FileHelper } = require("../tools/file_helper");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { Security } = require("../tools/security");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");

const router = express.Router();


// post comment
router.post("/comment", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let { topic_id } = req.body;
        let comment_created_date = new Date();
        let comment_reply_id = req.body.comment_reply_id;
        let comment_text = req.body.comment_text ?? "";

        let field_ok = Validator.validateFields({ topic_id }, res);
        if (!field_ok) {
            return;
        }

        let comment;

        if (comment_reply_id == 0) {
            comment = await DB.post_data("INSERT INTO comment(comment_text,comment_created_date,topic_id,user_id) VALUES(:comment_text,:comment_created_date,:topic_id,:user_id)", { comment_text, comment_created_date, topic_id, user_id });
        } else {
            comment = await DB.post_data("INSERT INTO comment(comment_text,comment_created_date,topic_id,user_id,comment_reply_id) VALUES(:comment_text,:comment_created_date,:topic_id,:user_id,:comment_reply_id)", { comment_text, comment_created_date, topic_id, user_id, comment_reply_id });
        }


        let comment_id = comment[0];
        
        res.send({ comment_id });

    } catch (error) {
        serverError(error, res);
    }
})

// Edit comment
router.patch("/text/comment/:comment_id", Security.authenticateToken, async (req, res) => {
    try {
        let comment_id = req.params.comment_id;
        let user_id = req.body.user_data.user_id;
        let { comment_text } = req.body;



        let field_ok = Validator.validateFields({ comment_text }, res);
        if (!field_ok) {
            return;
        }
        
        await DB.update_data("UPDATE comment set comment_text = :comment_text WHERE comment_id=:comment_id and user_id=:user_id", { comment_text, comment_id,user_id });

        res.sendStatus(200);


    } catch (error) {
        serverError(error, res);
    }
})

// point media to new comment
router.patch("/point_media/comment/:comment_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let comment_id = req.params.comment_id;
        let { comment_id_new } = req.body;

        if (!Validator.validateFields({ comment_id_new }, res)) {
            return;
        }

        await DB.update_data("update comment_file set comment_id=:comment_id_new where comment_id=:comment_id and user_id=:user_id", { comment_id, comment_id_new, user_id })
        await DB.update_data("update comment_audio set comment_id=:comment_id_new where comment_id=:comment_id and user_id=:user_id", { comment_id, comment_id_new, user_id })
        await DB.update_data("update comment_video set comment_id=:comment_id_new where comment_id=:comment_id and user_id=:user_id", { comment_id, comment_id_new, user_id })
        await DB.update_data("update comment_image set comment_id=:comment_id_new where comment_id=:comment_id and user_id=:user_id", { comment_id, comment_id_new, user_id })


        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// Delete comment
router.delete("/comment/:comment_id", Security.authenticateToken, async (req, res) => {
    try {

        let comment_id = req.params.comment_id;
        let user_id = req.body.user_data.user_id;

        await delete_comment_images(comment_id);

        await DB.delete_data("DELETE FROM comment WHERE comment_id=:comment_id and user_id=:user_id", { comment_id, user_id });
        res.sendStatus(200);

    } catch (error) {
        serverError(error, res);
    }
})

async function delete_comment_images(comment_id) {
    let images = await DB.get_data("select * from comment_image where comment_id=:comment_id", { comment_id });
    for (const image of images) {
        FileHelper.deleteFileFromServer(image.comment_image_url)
        FileHelper.deleteFileFromServer(image.comment_image_low_url)
    }
}


// get comment a single
router.get("/comment/:comment_id", async (req, res) => {
    try {
        let comment_id = req.params.comment_id;
        let comment = await DB.get_data("SELECT comment.*,user_username,avatar_file_id FROM comment,user WHERE comment.user_id = user.user_id and comment_id=:comment_id", { comment_id });

        if (comment.length > 0) {
            res.send(comment[0])
        } else {
            res.sendStatus(404);
        }

    } catch (error) {
        serverError(error, res);
    }
})

// get comments of a post
router.get("/comment/post/:topic_id/:offset", async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let limit = 10;
        let offset = parseInt(req.params.offset);
        let comments = await DB.get_data("SELECT comment.*,user_username,avatar_file_id FROM comment,user WHERE comment.user_id = user.user_id and topic_id=:topic_id order by comment_id DESC limit :limit offset :offset", { topic_id, limit, offset });
        res.send(comments);
    } catch (error) {
        serverError(error, res);
    }
})

// get the last comment
router.get("/latest_comment/post/:topic_id", async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let comment = await DB.get_data("select user_username,avatar_file_id,comment.* from comment,user where topic_id=:topic_id and comment.user_id = user.user_id order by comment_id DESC limit 1", { topic_id });
        if (comment.length == 0) {
            res.sendStatus(404);
        } else {
            res.send(comment[0]);
        }
    } catch (error) {
        serverError(error, res);
    }
})

// get the total comments
router.get("/total_comment/post/:topic_id", async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let total = await DB.get_data("select count(*) as total from comment where topic_id=:topic_id", { topic_id });
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;