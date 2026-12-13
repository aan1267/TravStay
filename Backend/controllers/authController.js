const userModel = require("../models/user.js");
const bcrypt = require("bcryptjs");
// const authenticate = require("../middleware/auth-middleware.js");
const jwt = require("jsonwebtoken");



const jwtSignup = async (req, res) => {
  const { username, email, password, cpassword } = req.body;

  if (!username || !email || !password) {
    return res.status(404).json({ message: "All Fields are required" });
  }

  try {
    let newUser = new userModel({
      username,
      email,
      password,
      cpassword,
    });
    // pasword hashing
    await newUser.save();
    return res.status(200).json({ status: 200, newUser });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

const jwtLogin = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(404).json({ message: "All Fields Required" });
  }
  try {
    const user = await userModel.findOne({ email: email });

    if (user) {
      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        return res.status(422).json({ error: "Invalid details" });
      } else {
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        // refreshToken save to db
        user.refreshToken = refreshToken;
        await user.save();

        // Refresh token sent via httpOnly cookie
        res.cookie("refreshToken", refreshToken, {
          httpOnly: true,
          secure: false,
          sameSite: "lax",
        });

        const result = {
          user: {
            _id: user._id,
            email: user.email,
            username: user.username,
          },
          accessToken,
        };
        return res.status(200).json({ status: 200, result });
      }
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

const refreshTokenHandler = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    // console.log("aanraha he", req.cookies?.refreshToken);

    if (!token) {
      return res.status(401).json({ message: "No refresh token" });
    }

    const decoded = jwt.verify(token, process.env.REFRESH_SECRET);

    const user = await userModel.findById(decoded._id);
    console.log(user.refreshToken !== token);
    if (!user || user.refreshToken !== token) {
      return res.status(403).json({ message: "Invalid refresh token" });
    }
    const newAccessToken = user.generateAccessToken();
    const newRefreshToken =  user.generateRefreshToken()

    // Replace the old refresh token with the new refresh token (refresh token rotation).
    user.refreshToken = newRefreshToken;
    await user.save()

    res.cookie("refreshToken",newRefreshToken,{
         httpOnly :true,
         secure : false,
         sameSite :"lax",
  })

    res.json({ accessToken: newAccessToken});
  } catch (e) {
    console.log("refresh failed", e);
    return res.status(401).json({ message: "Refresh failed" });
  }
};

const validuser = async (req, res) => {
  // console.log("done")
  try {
    const ValidUserOne = await userModel.findOne({ _id: req.userId });
    res.status(201).json({ status: 201, ValidUserOne });
  } catch (e) {
    console.log(e);
    res.status(500).json({ status: 500, message: "Server error" });
  }
};

const logout = async (req, res) => {
  try {
    const user = req.user;

    user.refreshToken = null;
    await user.save();

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    });

    res.status(200).json({ status: 200, message: "Logout successful" });
  } catch (e) {
    res.status(500).json({ status: 500, error: e.message });
  }
};



module.exports = {
  jwtLogin,
  refreshTokenHandler,
  jwtSignup,
  validuser,
  logout,
};

// refresh token me bhi kar sakte he  below multiple device []
// 1)  "Ek hi user password use karke alag-alag devices/browsers me login kar sakta hai.
// Har login pe naya JWT token generate hota hai, isliye same user ke multiple valid tokens ho sakte hain.
// Tokens -> user schema me -> array of objects ke form me store karte hain.
// Logout current device se karne par sirf current token remove hota hai; baaki devices ke tokens waise hi rahte hain aur logged in rehte hain."

