const express = require("express");
require("dotenv").config();
const cors = require("cors");
const app = express();
app.use(express.json());
app.use(cors());

const askQuestion = require("./utils/query");

app.post("/ask", async function (req, res) {
	try {
		const { question } = req.body;
		const result = await askQuestion(question);

		return res.status(200).json({
			status: "success",
			...result,
		});
	} catch (err) {
		return res.status(500).json({ status: "error", message: err.message });
	}
});

app.listen(3000, function () {
	console.log("Server Running");
});
