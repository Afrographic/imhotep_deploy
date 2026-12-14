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

router.post("/section", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let { section_name, course_id } = req.body;
        let fields_ok = Validator.validateFields({ section_name, course_id }, res);
        if (!fields_ok) {
            return;
        }

        if (!(await OwnerShipChecker.is_course_owner2(course_id, user_id))) {
            res.sendStatus(401);
        }

        section_name = HelperFunction.Ucase(section_name);
        let section_created_date = new Date();
        let section = await DB.post_data("INSERT INTO section(section_name,section_created_date,course_id,user_id) VALUES(:section_name,:section_created_date,:course_id,:user_id)", {
            section_name, section_created_date, course_id, user_id
        })

        let section_id = section[0];

        res.send({ section_id });

    } catch (error) {
        serverError(error, res);
    }
})

// edit section name
router.patch("/section/:section_id", Security.authenticateToken, async (req, res) => {
    try {
        let section_id = req.params.section_id;
        let user_id = req.body.user_data.user_id;
        if (!(await OwnerShipChecker.is_section_owner(section_id, user_id))) {
            res.sendStatus(401);
        }

        let { section_name } = req.body;
        if (!Validator.validateFields({ section_name }, res)) {
            res.sendStatus(401);
        }

        await DB.update_data("update section set section_name=:section_name where section_id=:section_id", { section_name, section_id });
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})

// Get all the section of a course
router.get("/section/course/:course_id", async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let sections = await DB.get_data("select * from section where course_id = :course_id", { course_id });
        res.send(sections);
    } catch (error) {
        serverError(error, res);
    }
})

// get the total videos of a section
router.get("/total_videos/section/:section_id", async (req, res) => {
    try {
        let section_id = req.params.section_id;
        let total = await DB.get_data("select count(*) as total from video where section_id=:section_id", { section_id });
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// Delete a section
router.delete("/section/:section_id", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let section_id = req.params.section_id;
        if (!(await OwnerShipChecker.is_section_owner(section_id, user_id))) {
            res.sendStatus(401);
        }


        let videos = await get_videos_of_section(section_id);
        let files = await get_files_of_videos(videos);
        delete_videos_from_servers(videos);
        delete_files_from_servers(files);

        // delete the section
        await DB.delete_data("delete from section where section_id=:section_id", { section_id })
        res.sendStatus(200);
    } catch (error) {
        serverError(error, res);
    }
})


async function get_videos_of_section(section_id) {
    return await DB.get_data("select * from video where section_id=:section_id", { section_id });
}

async function get_files_of_videos(videos) {
    let files = [];
    for (const video of videos) {
        let files_ = await DB.get_data(`select * from file where video_id=${video.video_id}`);
        files = files.concat(files_);
    }
    return files;
}

function delete_videos_from_servers(videos) {
    for (const video of videos) {
        FileHelper.deleteFileFromServer(video.video_url);
    }
}
function delete_files_from_servers(files) {
    for (const file of files) {
        FileHelper.deleteFileFromServer(file.file_url);
    }
}
 

// get section with associated videos for a given course
router.get("/section_with_videos/course/:course_id", Security.authenticateToken, async (req, res) => {
    try {
        let course_id = req.params.course_id;
        let user_id = req.body.user_data.user_id;
        
        let has_bought_course = await HelperFunction.has_bought_course(course_id, user_id);

        if (!has_bought_course) {
            return res.sendStatus(403);
        }
        
        let sections = await DB.get_data("select * from section where course_id=:course_id", { course_id });
        // get all the associated videos for a given section
        for (const section of sections) {
            let index = sections.indexOf(section);
            let videos = await DB.get_data(`select * from video where section_id = ${section.section_id}`);
            sections[index].videos = videos;
        }
        res.send(sections);
    } catch (error) {
        serverError(error, res);
    }
})


module.exports = router;