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

router.post("/topic", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let topic_created_date = new Date();
        let { topic_title, forum_id } = req.body;
        topic_title = topic_title ?? "";
        if (!Validator.validateFields({  forum_id }, res)) {
            return;
        }

        topic_title = HelperFunction.Ucase(topic_title);

        let topic = await DB.post_data("insert into topic(topic_title,topic_created_date,user_id,forum_id) values(:topic_title,:topic_created_date,:user_id,:forum_id)", {
            topic_title, topic_created_date, user_id, forum_id
        })

        let topic_id = topic[0]

        res.send({ topic_id });
    } catch (error) {
        serverError(error, res);
    }
})

// Edit topic title
router.patch("/topic/:topic_id", Security.authenticateToken, async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let user_id = req.body.user_data.user_id;
        let { topic_title } = req.body;

        topic_title = HelperFunction.Ucase(topic_title);

        await DB.update_data("update topic set topic_title=:topic_title where topic_id=:topic_id and user_id=:user_id", {
            topic_title, topic_id,user_id
        });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})


router.delete("/topic/:topic_id", Security.authenticateToken, async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let user_id = req.body.user_data.user_id;

        await delete_topic_images(topic_id);

        await DB.delete_data("delete from topic where topic_id=:topic_id and user_id=:user_id", { topic_id,user_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

async function delete_topic_images(topic_id) {
    let topics = await DB.get_data("select * from topic_image where topic_id=:topic_id", { topic_id });
    if (topics.length == 0) return;
    for (const topic of topics) {
        HelperFunction.delete_db_file("private_files","topic_image","topic_image_url","topic_image_id",topic.topic_image_id)
        HelperFunction.delete_db_file("private_files/image_thumbnails","topic_image","topic_image_low_url","topic_image_id",topic.topic_image_id)
    }
}

//get total topic of a forum
router.get("/total_topic/forum/:forum_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let forum_id = req.params.forum_id;
        let total = await DB.get_data("select count(*) as total from topic where forum_id=:forum_id", { forum_id });
        if (total.length == 0) {
            res.send({total:0})
            return;
        }
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get all the topic of video`
router.get("/topic/forum/:forum_id/offset/:offset", Security.authenticateToken, async (req, res) => {
    try {
        let forum_id = req.params.forum_id;
        let offset = parseInt(req.params.offset);
        let limit = 10;

        let topics = await DB.get_data("select user.user_username,user.avatar_file_id,topic.* from topic,user where forum_id=:forum_id and topic.user_id= user.user_id order by topic_id DESC limit :limit offset :offset", { forum_id, limit, offset });

        res.send(topics);
    } catch (error) {
        serverError(error, res);
    }
})

// get total messages of a topic
router.get("/total_message/topic/:topic_id", Security.authenticateToken, async (req, res) => {
    try {
        let topic_id = req.params.topic_id;
        let total = await DB.get_data("select count(comment_id) as total from comment where topic_id=:topic_id", { topic_id });
        if (total.length == 0) {
            res.send({ total: 0 })
            return;
        }
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;