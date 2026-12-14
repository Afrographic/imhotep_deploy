const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");
const router = express.Router();
const fs = require("fs");
const jwt = require("jsonwebtoken"); 
const { Drive_Service } = require("../services/drive/drive");

router.get("/stream/:token/:video_url", async (req, res) => {
    try {
        let token = req.params.token;

        jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, async (err, user_data) => {
            if (err) return res.sendStatus(401);

            // Must stream only if the user if the owner of the course or if he has bought the course
            let user_id = user_data.user_id;
            let video_url = req.params.video_url;
            let video = await get_video(video_url);

            if (video == undefined) {
                res.sendStatus(401);
                return;
            }

            let video_owner = user_id == video.user_id;
            let has_bought = await get_user_course(video.course_id,user_id);

            if (!(video_owner || has_bought)) {
                res.sendStatus(401);
                return;
            }

            const range = req.headers.range;
            if (!range) {
                res.status(400).send('error');
                return;
            }

            let video_path = 'private_files/' + video_url;
            const video_size = fs.statSync(video_path).size;
            const chunkSize = 10 ** 6;

            const start = Number(range.replace(/\D/g, ''));
            const end = Math.min(start + chunkSize, video_size - 1);
            const content_length = end - start + 1;

            const headers = {
                "Content-Range": `bytes ${start}-${end}/${video_size}`,
                "Accept-Ranges": "bytes",
                "Content-Length": content_length,
                "Content-Type": "video/mp4"
            } 

            res.writeHead(206, headers);

            const video_stream = fs.createReadStream(video_path, { start, end })

            video_stream.pipe(res);
        })
    } catch (error) {
        serverError(error, res);
    }
})

async function get_video(video_url) {
    let videos = await DB.get_data("select * from video where video_url = :video_url", { video_url });
    if (videos.length == 0) return undefined;
    return videos[0];
}

async function get_user_course(course_id, user_id) {
    let res = await DB.get_data("select * from my_course where user_id=:user_id and course_id=:course_id", { user_id, course_id });
    return res.length > 0;
}

router.get("/stream_file_open/:file_id", async (req, res) => {
    try {
        let file_id = req.params.file_id;
        let stream = await Drive_Service.stream_file(file_id);
        stream.pipe(res);
    } catch (error) {
        serverError(error, res);
    }
})

router.get("/stream_file_secure/token/:token/file_id/:file_id", async (req, res) => {
    try {
        let token = req.params.token;

        jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, async (err, user_data) => {
            if (err) return res.sendStatus(401);

            let file_id = req.params.file_id;
        
            let stream = await Drive_Service.stream_file(file_id);
            stream.pipe(res);
        });
       
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;