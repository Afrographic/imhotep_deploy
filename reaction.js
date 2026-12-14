const express = require("express");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { HelperFunction } = require("../tools/helper_function");
const router = express.Router();

router.post("/reaction", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let reaction_created_date = new Date();
        let { reaction_emoji, comment_id } = req.body;

        if (!Validator.validateFields({ reaction_emoji, comment_id }, res)) {
            return;
        }

        if (!HelperFunction.is_emojie(reaction_emoji)) {
            res.sendStatus(401);
            return;
        }

        // delete old reaction if any
        await DB.delete_data("delete from reaction where user_id=:user_id and comment_id=:comment_id", { user_id, comment_id });

        let reaction = await DB.post_data("insert into reaction(reaction_emoji,reaction_created_date,user_id,comment_id) values(:reaction_emoji,:reaction_created_date,:user_id,:comment_id)", { reaction_emoji, reaction_created_date, user_id, comment_id });
        
        let reaction_id = reaction[0];

        res.send({ reaction_id });

    } catch (error) {
        serverError(error, res);
    }
})

router.delete("/reaction/:reaction_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let reaction_id = req.params.reaction_id;

        await DB.delete_data("delete from reaction where reaction_id=:reaction_id and user_id=:user_id", { reaction_id, user_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})


// get all the reaction of a comment
router.get("/reaction/comment/:comment_id", async (req, res) => {
    try {
        let comment_id = req.params.comment_id;
        let reactions = await DB.get_data("select user_username,avatar_file_id,reaction.* from reaction,user where comment_id=:comment_id and reaction.user_id=user.user_id", { comment_id });
        res.send(reactions);
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;