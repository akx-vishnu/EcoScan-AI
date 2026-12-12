from marshmallow import Schema, fields, validate

SHORT_TEXT = validate.Length(max=500)


class SignupSchema(Schema):
    username = fields.String(required=True, validate=validate.Length(min=3, max=150))
    email = fields.Email(required=True, validate=validate.Length(max=150))
    password = fields.String(required=True, validate=validate.Length(min=8, max=128))


class ProfileUpdateSchema(Schema):
    healthConditions = fields.String(load_default='', validate=SHORT_TEXT)
    allergies = fields.String(load_default='', validate=SHORT_TEXT)
    dietType = fields.String(load_default='general',
                             validate=validate.OneOf(['general', 'vegan', 'vegetarian', 'keto']))
    ingredientsToAvoid = fields.String(load_default='', validate=SHORT_TEXT)
