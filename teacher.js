const express = require("express");
const { Security } = require("../tools/security");
const { DB } = require("../db");
const { serverError } = require("../tools/serverError");
const { Validator } = require("../tools/validator");

const Axios_Private = require("../tools/axios");
const { Course_Controller } = require("../controllers/course_controller");
const { Consts } = require("../consts");
const router = express.Router();

router.post("/teacher", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        console.log(user_id);
        let { teacher_bio, user_address } = req.body;
        let teacher_created_date = new Date();
        let payment_amount = 25000;
        let payment_website = "Imhotep";
        let payment_id = 0;


        let field_ok = Validator.validateFields({ teacher_bio, user_address }, res);
        if (!field_ok) {
            return;
        }

        let body = {
            payment_amount: payment_amount,
            user_address: user_address,
            payment_website: payment_website
        }

        let axios_response = await Axios_Private.post_external(`${Consts.WALLET_URL}/api/payment`, body);

        if (axios_response.status == 300) {
            res.status(401).send({ status: 300, msg: "Montant invalide" });
            return;
        }
        if (axios_response.status == 301) {
            res.status(401).send({ status: 301, msg: "Aucun wallet n'est associe a cette addresse!" });
            return;
        }

        if (axios_response.status == 302) {
            res.status(401).send({ status: 302, msg: "Votre solde est insufissant!" });
            return;
        }

        if (axios_response.status == 200) {
            payment_id = axios_response.payment_id;
            let context_id = await create_user_context(user_id);
            await update_user_context(user_id, context_id);

            await DB.post_data("INSERT INTO teacher(teacher_bio,teacher_created_date,user_id,payment_id,user_address) VALUES(:teacher_bio,:teacher_created_date,:user_id,:payment_id,:user_address)", {
                teacher_bio, teacher_created_date, user_id, payment_id, user_address
            })

            res.send({ status: 200, payment_id: payment_id });
            return;
        }

        res.status(401).send({ status: 401, msg: "Erreur serveur!" });

    } catch (error) {
        serverError(error, res);
    }
});

// Demande de retrait

// router.patch("/update_teacher_payment_id", Security.authenticateToken, async (req, res) => {
//     try {
//         let user_id = req.body.user_data.user_id;
//         let { payment_id } = req.body;
//         if (!Validator.validateFields({ payment_id }, res)) {
//             res.sendStatus(401);
//             return;
//         }

//         let current_payment_id = await get_teacher_payment_id(user_id);


//     } catch (error) {
//         serverError(error, res);
//     }
// })

// async function get_teacher_payment_id(user_id) {
//     let teachers = await DB.get_data("select payment_id from teacher where user_id=:user_id", { user_id });
//     if (teachers.length > 0) {
//         return teachers[0].payment_id == null;
//     }
//     return 
// }

async function create_user_context(user_id) {
    let context_name = `context${user_id}`;
    let context_created_date = new Date();
    let response = await DB.post_data("INSERT INTO context(context_name,context_created_date,user_id) VALUES(:context_name,:context_created_date,:user_id)", { context_name, context_created_date, user_id });
    return response[0];
}

async function update_user_context(user_id, context_id) {
    await DB.update_data("UPDATE user set context_id=:context_id WHERE user_id=:user_id", { context_id, user_id });
}


// get teacher status
router.get("/teacher_status", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let data = await DB.get_data("select teacher_id from teacher where user_id=:user_id", { user_id });
        res.send({
            is_teacher: data.length > 0
        })
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher activated status
router.get("/teacher_activated_status", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let data = await DB.get_data("select teacher_is_activated from teacher where user_id=:user_id", { user_id });
        if (data.length > 0) {
            res.send({
                teacher_is_activated: data[0].teacher_is_activated == 1
            })
            return;
        }

        res.send({
            teacher_is_activated: false
        })

    } catch (error) {
        serverError(error, res);
    }
})


// get teacher data
router.get("/teacher/user_id/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        let teachers = await DB.get_data("select twitter,facebook,linkedin,instagram,tiktok,telegram,context_id,teacher_bio,teacher_created_date,teacher.user_id,user_username,avatar_file_id from user,teacher where teacher.user_id = :user_id and teacher.user_id = user.user_id", { user_id });
        res.send(teachers);
    } catch (error) {
        serverError(error, res);
    }
});

// get courses per section
router.get("/context_courses/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let courses = [];
        let courses_ = await DB.get_data("select course_id from course where course.context_id=:context_id", { context_id })
        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }
        res.send(courses);
    } catch (error) {
        serverError(error, res);
    }
})

// get teacher private data
router.get("/private_data/teacher", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let teachers = await DB.get_data("select * from teacher where user_id=:user_id", { user_id });
        res.send(teachers);
    } catch (error) {
        serverError(error, res);
    }
})

// get total sold courses
router.get("/total_sold_course", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let total = await DB.get_data("select count(*) as total from my_course,course where my_course.course_id=course.course_id and course.user_id = :user_id ", { user_id });
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
});

// activate teacher account
router.get("/activate_teacher", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let teachers = await get_teacher_payment_info(user_id);
        if (teachers.length == 0) {
            res.sendStatus(404);
            return;
        }
        let teacher = teachers[0];

        // check if payment is confirmed
        let payment = await Axios_Private.get_external(`${Consts.WALLET_URL}/api/check_confirm_payment/${teacher.payment_id}/${teacher.user_address}`);

        if (!payment.confirmed) {
            res.send({ status: 401, msg: "Payment non confirme!" });
            return;
        }
        
        await DB.update_data("update teacher set teacher_is_activated = 1 where user_id=:user_id", { user_id });
        
        res.send({ status: 200, msg: "Compte active avec succes!" });

    } catch (error) {
        serverError(error, res);
    }
})

async function get_teacher_payment_info(user_id) {
    let teachers = await DB.get_data("select payment_id,user_address from teacher where user_id=:user_id", { user_id });
    return teachers;
}

// get total teacher courses
router.get("/total_courses", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let response = await DB.get_data("select count(*) as total from course where user_id=:user_id", { user_id });
        res.send({ total: response[0].total });
    } catch (error) {
        serverError(error, res);
    }
})
 
// get total teacher total domaines
router.get("/total_domaines", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let response = await DB.get_data("select count(*) as total from context where user_id=:user_id", { user_id });
        res.send({ total: response[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get total teacher languages
router.get("/total_languages", [Security.authenticateToken, Security.valid_teacher], async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let response = await DB.get_data("select count(*) as total from language where user_id=:user_id", { user_id });
        res.send({ total: response[0].total });
    } catch (error) {
        serverError(error, res);
    }
}) 

// check teacher state
router.get("/teacher_active", Security.authenticateToken, async (req, res) => {
    try {
        let user_id = req.body.user_data.user_id;
        let teachers = await DB.get_data("select teacher_id from teacher where user_id=:user_id and teacher_is_activated = 1", { user_id })
        res.send({ is_active:teachers.length > 0})
    } catch (error) {
        serverError(error, res);
    }
})

// get total online courses
router.get("/total_online_courses/:user_id", async (req, res) => {
    try {
        let user_id = req.params.user_id;
        var total = await DB.get_data("select count(course_id) as total from course where course_is_online = 1 and user_id =:user_id", { user_id });
        res.send({ total: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

module.exports = router;