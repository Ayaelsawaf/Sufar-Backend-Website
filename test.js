require("dotenv").config();
const cloudinary = require("./src/config/cloudinary");
cloudinary.uploader.upload("./Images/cairo/hilton-grand-nile/general/27.jpg")
.then(res => console.log(res.secure_url))
  .catch(err => console.log(err));

