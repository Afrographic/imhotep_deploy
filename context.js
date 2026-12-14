const express = require("express");
const router = express.Router();
const { Security } = require("../tools/security");
const { Validator } = require("../tools/validator");
const { HelperFunction } = require("../tools/helper_function");
const { serverError } = require("../tools/serverError");
const { DB } = require("../db");
const { OwnerShipChecker } = require("../tools/ownership_function");
const Axios_Private = require("../tools/axios");
const { Context_Controller } = require("../controllers/context_controller");
const { Course_Controller } = require("../controllers/course_controller");

router.post("/context/user", Security.authenticateToken, async (req, res) => {
    try {

        let { context_parent_id, context_name } = req.body;
        let user_id = req.body.user_data.user_id;
        let field_ok = Validator.validateFields({ context_parent_id, context_name }, res);
        if (!field_ok) {
            return; 
        }
        console.log(context_parent_id)
        console.log(user_id)
        if (!(await OwnerShipChecker.is_context_owner(context_parent_id, user_id))) {

            res.status(401).send({
                status: 401,
                msg: "YOu don't the right to use this context!"
            })
            return;
        }

        let context_created_date = new Date();
        context_name = HelperFunction.Ucase(context_name);
        await DB.post_data("INSERT INTO context(context_name,context_parent_id,context_created_date,user_id) VALUES(:context_name,:context_parent_id,:context_created_date,:user_id)", { context_name, context_parent_id, context_created_date, user_id });

        res.send({
            status: 200,
            msg: "Context created successfully!!"
        })

    } catch (error) {
        serverError(error, res);
    }
})


// Move to context to a parent directory
router.patch("/user/parent/context/:context_id", Security.authenticateToken, async (req, res) => {
    try {

        let { context_parent_id } = req.body;
        let context_id = req.params.context_id;
        let user_id = req.body.user_data.user_id;

        let fields_ok = Validator.validateFields({ context_parent_id }, res);
        if (!fields_ok) {
            return;
        }

        if (context_id === context_parent_id) {
            res.sendStatus(401);
            return;
        }
        // check for context ownership
        if (!(await OwnerShipChecker.is_context_owner(user_id, context_id))) {
            res.sendStatus(401);
            return;
        }
        // check for parent context ownership
        if (!(await OwnerShipChecker.is_context_owner(user_id, context_parent_id))) {
            res.sendStatus(401);
            return;
        }

        await DB.update_data("update context set context_parent_id=:context_parent_id where context_id=:context_id", {
            context_id, context_parent_id
        })

        res.send({
            status: 200,
            msg: "Parent context set successfully"
        })


    } catch (error) {
        serverError(error, res);
    }
})


// Rename context
router.patch("/user/rename/context", Security.authenticateToken, async (req, res) => {
    try {

        let { context_name, context_id } = req.body;
        let user_id = req.body.user_data.user_id;


        let fields_ok = Validator.validateFields({ context_name, context_id }, res);
        if (!fields_ok) {
            return;
        }

        // check for context ownership
        if (!(await OwnerShipChecker.is_context_owner(context_id, user_id))) {
            res.sendStatus(401);
            return;
        }

        context_name = HelperFunction.Ucase(context_name);

        await DB.update_data("update context set context_name=:context_name where context_id=:context_id", {
            context_name, context_id,
        })


        res.send({
            status: 200,
            msg: "context renamed successfully!"
        })


    } catch (error) {
        serverError(error, res);
    }
})


// Delete context
router.delete("/context/:context_id", Security.authenticateToken, async (req, res) => {
    try {

        let context_id = req.params.context_id;
        let user_id = req.body.user_data.user_id;
        
        await DB.update_data("delete from context where context_id=:context_id and user_id=:user_id and context_parent_id IS NOT NULL", { context_id,user_id });

        res.send({
            status: 200,
            msg: "context Deleted successfully!"
        })

    } catch (error) {
        serverError(error, res);
    }
})

// Get context tree of a course
router.get("/tree/context/:context_id", async (req, res) => {
    try {
        let contexts = [];
        let context_id = req.params.context_id;
        if (!await context_exist(context_id, res)) {
            return;
        }

        let context_item = await get_context_item(context_id);
        contexts.push(context_item);
        while (context_item.context_parent_id != null) {
            let parent_context = await get_context_item(context_item.context_parent_id);
            contexts.unshift(parent_context);
            context_item = parent_context;
        }
        contexts.shift();
        res.send(contexts)

    } catch (error) {
        serverError(error, res);
    }
})    
  
async function get_context_item(context_id) {
    let context = await DB.get_data("SELECT * FROM context where context_id=:context_id", { context_id });
    return context[0];
} 

async function context_exist(context_id, res) {
    let response = await DB.get_data("SELECT * from context where context_id=:context_id", { context_id });
    if (response.length <= 0) {
        res.sendStatus(401);
        return false;
    }
    return true;
}

// Count the sub contexts of a context
router.get("/sub_context/context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let data = await DB.get_data("SELECT count(*) as total FROM context WHERE context_parent_id = :context_id", { context_id });
        res.send({
            total: data[0].total
        })
    } catch (error) {
        serverError(error, res);;
    }
})

// Get a single context
router.get("/context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let context = await DB.get_data("SELECT user_avatar,user_username,c1.*,c2.context_name as context_parent_name FROM context as c1,context as c2,user WHERE  c1.context_parent_id = c2.context_id AND c1.context_id = :context_id and c1.user_id = user.user_id ORDER BY c1.context_id DESC", { context_id });
        res.send(context[0]);
    } catch (error) {
        serverError(error, res);
    }
})

// Get the contexts of a root context
router.get("/user/context/:root_context_id", async (req, res) => {
    try {
        let root_context_id = req.params.root_context_id;
        let contexts = await DB.get_data("SELECT user_avatar,user_username,c1.*,c2.context_name as context_parent_name FROM context as c1,context as c2,user WHERE  c1.context_parent_id = c2.context_id AND c1.context_parent_id = :root_context_id and c1.user_id = user.user_id  ORDER BY c1.context_id DESC", { root_context_id });
        res.send(contexts)
    } catch (error) {
        serverError(error, res);
    }
})




// get all the context of a root context
router.get("/all_contexts/context/:context_id", async (req, res) => {
    try {
        let contexts = [];
        let context_id = req.params.context_id;
        async function get_sub_contexts(context_id) {
            let child_contexts = await Context_Controller.get_context_of_root_contexts(context_id);
            for (const context_item of child_contexts) {
                await get_sub_contexts(context_item.context_id);
            }
            if (child_contexts.length > 0) {
                contexts = contexts.concat(child_contexts);
            }
        }
        await get_sub_contexts(context_id);
        res.send(contexts);

    } catch (error) {
        serverError(error, res)
    }
})

// get teacher context with total courses
router.get("/teacher_context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let contexts = await DB.get_data("select * from context where context_parent_id=:context_id", { context_id });
        contexts = await count_courses(contexts);
        res.send(contexts);
    } catch (error) {
        serverError(error, res);   
    }
})  

async function count_courses(contexts) {
    for (const context of contexts) {
        let index = contexts.indexOf(context);
        let context_id = context.context_id;
        let total = await DB.get_data("select count(*) as total from course where context_id=:context_id", { context_id });
        context.total_courses = total[0].total;
        contexts[index] = context;
    }
    return contexts;
}

// Counts all the courses of contexts and sub-contexts
router.get("/count_all_courses/context/:context_id", async (req, res) => {
    try {
        let total_courses = 0;
        let context_id = req.params.context_id;
        let data = await Context_Controller.count_courses_of_a_context(context_id);
        total_courses = data.total;
        let sub_contexts = await Context_Controller.get_all_context_of_a_context(context_id);
        for (const context of sub_contexts) {
            data = await Context_Controller.count_courses_of_a_context(context.context_id);
            total_courses += data.total;
        }
        res.send({ total_courses });
    } catch (error) {
        serverError(error, res);
    }
})



// counts courses of a context
router.get("/count/course/context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let data = await DB.get_data("SELECT count(*) as total FROM course WHERE context_id=:context_id", { context_id });
        res.send({
            status: 200,
            total: data[0].total
        })
    } catch (error) {
        serverError(error, res);
    }
})

// Get course of a context
router.get("/course/context/:context_id/:offset", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let offset = parseInt(req.params.offset);
        let limit = 10;
        let courses = await DB.get_data("SELECT * FROM course WHERE context_id=:context_id ORDER BY course_id DESC LIMIT :limit OFFSET :offset", { context_id, limit, offset });
        res.send({
            status: 200,
            courses: courses
        })
    } catch (error) {
        serverError(error, res);
    }
})

// count total online courses for a given context 
router.get("/total_online_context/:context_id", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let total = await DB.get_data("select count(*) as total from course where context_id=:context_id and course_is_online=1", { context_id });
        res.send({ total_courses: total[0].total });
    } catch (error) {
        serverError(error, res);
    }
})

// get context online course 
router.get("/context_courses/context/:context_id/offset/:offset", async (req, res) => {
    try {
        let context_id = req.params.context_id;
        let offset = parseInt(req.params.offset);
        let limit = 10; 

        let courses = [];
        let courses_ = await DB.get_data(`select course_id from course where course_is_online = 1  and course.context_id=${context_id} limit ${limit} offset ${offset} `, {});

        for (const course_ of courses_) {
            let courses_res = await Course_Controller.get_market_course(course_.course_id);
            courses.push(courses_res[0])
        }

        res.send(courses);

    } catch (error) {
        serverError(error, res);
    }
});

module.exports = router;