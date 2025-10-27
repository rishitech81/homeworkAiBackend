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
                .pattern(/^\+91\s[6-9][0-9]{9}$/)
                .label("Mobile Number"),

            "address": Joi.string()
                .label("address"),

            "state": Joi.string()
                .label("state"),

            "grade": Joi.string()
                .label("address"),

            "userType": Joi.string()
                .trim()
                .label("User Type"),

            "useSubscription": Joi.boolean()
                .label("Use subscription"),

            "isActive": Joi.boolean()
                .label("Is active"),

            "isDeleted": Joi.boolean()
                .label("Is deleted"),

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

            "type": Joi.string()
                .trim()
                .lowercase()
                .label("Type"),

            "currency": Joi.string()
                .trim()
                .label("Currency"),

            "features": Joi.array()
                .label("Features"),

            "tokensBalance": Joi.number()
                .label("Tokens Balance"),

            "storage": Joi.number()
                .label("Storage"),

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

            "type": Joi.string()
                .trim()
                .lowercase()
                .label("Type"),

            "activeDate": Joi.date()
                .required()
                .label("Active date"),

            "expireDate": Joi.date()
                .required()
                .label("Expire date"),

            "durationInDays": Joi.number()
                .required()
                .label("Duration in Days"),

            "tokensBalance": Joi.number()
                .label("Tokens Balance"),

            "storage": Joi.number()
                .label("Storage"),

            "status": Joi.string()
                .trim()
                .required()
                .label("status"),

            "expire": Joi.boolean()
                .label("Expire"),

            "isUpgrade": Joi.boolean()
                .label("Is Upgrade"),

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

const validateUserPassword = async (data) => {
    try {
        const passwordSchema = Joi.string()
            .min(8)
            .max(20)
            .required()
            .custom((value, helpers) => {
                const errors = [];

                if (!/[A-Z]/.test(value)) {
                    errors.push("at least one uppercase letter");
                }
                if (!/[a-z]/.test(value)) {
                    errors.push("at least one lowercase letter");
                }
                if (!/[0-9]/.test(value)) {
                    errors.push("at least one number");
                }
                if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) {
                    errors.push("at least one special character");
                }

                if (errors.length > 0) {
                    return helpers.error("any.invalid", { errors });
                }

                return value;
            })
            .messages({
                "string.base": "Password must be a string.",
                "string.empty": "Password is required.",
                "string.min": "Password must be at least 8 characters long.",
                "string.max": "Password cannot exceed 20 characters.",
                "any.invalid": "Password must contain {#errors}.",
            });

        const schema = Joi.object({
            "password": passwordSchema
        });
        const { error } = schema.validate(data);
        if (error) {
            return {
                "status": staticStatus?.FALSE,
                "message": `${staticMessage?.VALIDATION_FAILED} ${error.message}`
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
    validateUserSubscription,
    validateUserPassword
};
