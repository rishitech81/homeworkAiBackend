const Joi = require("joi");
const staticMessage = require("../static/message");
const staticStatus = require("../static/status");

const validateUser = async (data) => {
    try {
        const validateUserSchema = Joi.object({
            "id": Joi.string()
                .label("Id"),

            "name": Joi.string()
                .trim()
                .required()
                .label("Full Name"),

            "email": Joi.string()
                .email()
                .trim()
                .required()
                .lowercase()
                .label("Email"),

            "password": Joi.string()
                .required()
                .label("Password"),

            "contactNumber": Joi.string()
                .trim()
                .pattern(/^[6-9][0-9]{9}$/)
                .label("Mobile Number"),

            "address": Joi.string()
                .label("Picture"),

            "userType": Joi.string()
                .trim()
                .label("User Type"),

            "useSubscription": Joi.boolean()
                .label("Use subscription"),

            "isActive": Joi.boolean()
                .label("Is active"),

            "createdAt": Joi.date()
                .label("Created At"),

            "updatedAt": Joi.date()
                .label("Updated At")

        }).label("User Validation Schema");

        const { error } = validateUserSchema.validate(data);
        if (error) {
            return {
                "status": staticStatus?.FALSE,
                "message": `${staticMessage?.VALIDATION_FAILED} ${error.details[0].message}`
            };
        }

        return { "status": staticStatus?.TRUE };
    } catch (error) {
        return {
            "status": staticStatus?.FALSE,
            "message": `${error}`
        };
    }
};

const validateSubscription = async (data) => {
    try {
        const validateSubscriptionSchema = Joi.object({
            "id": Joi.string()
                .trim()
                .required()
                .label("Id"),

            "title": Joi.string()
                .trim()
                .lowercase()
                .label("Title"),

            "description": Joi.string()
                .trim()
                .label("Description"),

            "price": Joi.number()
                .label("Price"),

            "frequency": Joi.string()
                .trim()
                .lowercase()
                .label("Frequency"),

            "currency": Joi.string()
                .trim()
                .label("Currency"),

            "features": Joi.array()
                .label("Features"),

            "isActive": Joi.boolean()
                .label("Is active"),

            "createdAt": Joi.date()
                .label("Created At"),

            "updatedAt": Joi.date()
                .label("Updated At")
        }).label("Subscription Schema");

        const { error } = validateSubscriptionSchema.validate(data);
        if (error) {
            return {
                "status": staticStatus?.FALSE,
                "message": `${staticMessage?.VALIDATION_FAILED} ${error.details[0].message}`
            };
        }

        return { "status": staticStatus?.TRUE };
    } catch (error) {
        return {
            "status": staticStatus?.FALSE,
            "message": `${error}`
        };
    }
};

const validateUserSubscription = async (data) => {
    try {
        const validateUserSubscriptionSchema = Joi.object({
            "id": Joi.string()
                .trim()
                .required()
                .label("Id"),

            "userId": Joi.string()
                .trim()
                .required()
                .label("User id"),

            "subscriptionId": Joi.string()
                .trim()
                .required()
                .label("Subscription id"),

            "activeDate": Joi.date()
                .required()
                .label("Active date"),

            "expireDate": Joi.date()
                .required()
                .label("Expire date"),

            "durationInDays": Joi.number()
                .required()
                .label("Duration in Days"),

            "status": Joi.string()
                .trim()
                .required()
                .label("status"),

            "expire": Joi.boolean()
                .label("Expire"),

            "createdAt": Joi.date()
                .label("Created At"),

            "updatedAt": Joi.date()
                .label("Updated At")
        }).label("Subscription Schema");

        const { error } = validateUserSubscriptionSchema.validate(data);
        if (error) {
            return {
                "status": staticStatus?.FALSE,
                "message": `${staticMessage?.VALIDATION_FAILED} ${error.details[0].message}`
            };
        }

        return { "status": staticStatus?.TRUE };
    } catch (error) {
        return {
            "status": staticStatus?.FALSE,
            "message": `${error}`
        };
    }
};
module.exports = {
    validateUser,
    validateSubscription,
    validateUserSubscription
};
