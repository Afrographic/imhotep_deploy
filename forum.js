const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { HelperFunction } = require("../tools/helper_function");
const { Consts } = require("../consts");
const { FileHelper } = require("../tools/file_helper");
const Axios_Private = require("../tools/axios");
const { Topic_controller } = require("../controllers/topic_controller");
const router = express.Router();

router.get("/forum_total_messages/:forum_id", Security.authenticateToken, async (req, res) => {
    try {
        let forum_id = req.params.forum_id;
        let topics = await DB.get_data("select topic_id from topic where forum_id=:forum_id", { forum_id });
      
        let total = 0;
        for (const topic of topics) {
            let data = await Topic_controller.get_total_message(topic.topic_id);
            total += data.total;
        }
        res.send({ total });
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;