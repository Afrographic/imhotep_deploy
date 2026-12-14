const express = require("express");
const { DB } = require("../db");
const { OwnerShipChecker } = require("../tools/ownership_function");
const { Security } = require("../tools/security");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const router = express.Router();


// Follow a user
router.post("/follow", Security.authenticateToken, async (req, res) => {
    try {
        if (OwnerShipChecker.isOwner(req, res)) {
            let { follow_id } = req.body;
            let user_id = req.body.user_data.user_id;
            let fields_ok = Validator.validateFields({ follow_id }, res);
            if (!fields_ok) {
                return;
            }

            if (user_id == follow_id) {
                res.sendStatus(401);
                return;
            }

            await DB.post_data("INSERT INTO follow(user_id,follow_id) VALUES(:user_id,:follow_id)", {
                user_id, follow_id
            })

            res.send({
                status: 200,
                msg: "Follow added"
            })
        }


    } catch (error) {
        serverError(error, res);
    }
})

// UnFollow a user
router.delete("/un_follow/:follow_id", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let follow_id = req.params.follow_id;
        await DB.delete_data("DELETE FROM follow WHERE user_id=:user_id AND follow_id=:follow_id", {
            user_id, follow_id
        })
        res.send({
            status: 200,
            msg: "Unfollowed successfully!"
        })


    } catch (error) {
        serverError(error, res);
    }
})

// Get the followers of a user
router.get("/follow/user", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let followers = await DB.get_data("SELECT user.user_id,user_avatar,user_username FROM follow,user WHERE follow_id=:user_id AND follow.user_id=user.user_id", {
            user_id
        });

        res.send({
            status: 200,
            followers: followers
        })

    } catch (error) {
        serverError(error, res);
    }
})
// Get the following of a user
router.get("/following/user", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let followers = await DB.get_data("SELECT user.user_id,user_avatar,user_username FROM follow,user WHERE follow.user_id=:user_id AND follow.follow_id=user.user_id", {
            user_id
        });

        res.send({
            status: 200,
            followers: followers
        })

    } catch (error) {
        serverError(error, res);
    }
})


// Count the followers of a user
router.get("/follow/count/user", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let followers = await DB.get_data("SELECT count(*) as follower FROM follow WHERE follow_id=:user_id", {
            user_id
        });

        res.send({
            status: 200,
            total_follower: followers[0].follower
        })


    } catch (error) {
        serverError(error, res);
    }
})

// Count the following of a user
router.get("/following/count/user", Security.authenticateToken, async (req, res) => {
    try {


        let user_id = req.body.user_data.user_id;
        let followers = await DB.get_data("SELECT count(*) as follower FROM follow WHERE user_id=:user_id", {
            user_id
        });

        res.send({
            status: 200,
            total_follower: followers[0].follower
        })


    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;