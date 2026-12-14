const express = require("express");
const router = express.Router();
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const { HelperFunction } = require("../tools/helper_function");
const { serverError } = require("../tools/serverError");
const { DB } = require("../db");
const { OwnerShipChecker } = require("../tools/ownership_function");

// Create link
router.post("/link", Security.authenticateToken, async (req, res) => {
    try {

        let user_id = req.body.user_data.user_id;
        let { link_description, link_value, video_id } = req.body;
        if (!Validator.validateFields({ link_description, link_value, video_id }, res)) {
            return;
        }

        if (!(await OwnerShipChecker.is_video_owner(video_id, user_id))) {
        
            res.sendStatus(401);
            return;
        }

        link_description = HelperFunction.Ucase(link_description);

        if (!HelperFunction.correctURL(link_value)) {
            res.sendStatus(401);
            return;
        }

        let link = await DB.post_data("insert into link(link_description,link_value,video_id,user_id) values(:link_description,:link_value,:video_id,:user_id)", { link_description, link_value, video_id, user_id });
        let link_id = link[0];
        res.send({link_id});
    } catch (error) {
        serverError(error, res);
    }
})

//update link description
router.patch("/description/link/:link_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let link_id = req.params.link_id;

        let { link_description } = req.body;
        if (!Validator.validateFields({ link_description }, res)) {
            return;
        }

        await DB.update_data("update link set link_description=:link_description where link_id=:link_id and user_id=:user_id", { link_description, link_id, user_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

//update link URL
router.patch("/link/link/:link_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let link_id = req.params.link_id;

        let { link_value } = req.body;
        if (!Validator.validateFields({ link_value }, res)) {
            return;
        }

        if (!HelperFunction.correctURL(link_value)) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update link set link_value=:link_value where link_id=:link_id and user_id=:user_id", { link_value, link_id, user_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

//delete link
router.delete("/link/:link_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let link_id = req.params.link_id;

        await DB.delete_data('delete from link where link_id=:link_id and user_id=:user_id', { link_id, user_id });

        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
});

// get the links
router.get("/link/video/:video_id", Security.authenticateToken, async (req, res) => {
    try {
        let video_id = req.params.video_id;
        let links = await DB.get_data("select * from link where video_id=:video_id", { video_id });
        res.send(links);
    } catch (error) {
        serverError(error, res);
    }
})
module.exports = router;