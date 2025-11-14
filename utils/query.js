const path = require("path");
const { CloudClient } = require("chromadb");
const Groq = require("groq-sdk");
const { HfInference } = require("@huggingface/inference");

require("dotenv").config({
	path: path.resolve(__dirname, "../.env"),
});

const {
	CHROMO_DB_API,
	CHROMO_DB_TENANT,
	CHROMO_DB_NAME,
	HUGGING_FACE_TOKEN,
	MODEL_ID,
	GROQ_API_KEY,
} = process.env;

const hf = new HfInference(HUGGING_FACE_TOKEN);

// Chroma DB
const chroma = new CloudClient({
	apiKey: CHROMO_DB_API,
	tenant: CHROMO_DB_TENANT,
	database: CHROMO_DB_NAME,
});

const groq = new Groq({
	apiKey: GROQ_API_KEY,
});

async function embedQuestion(text) {
	const res = await hf.featureExtraction({
		model: MODEL_ID,
		inputs: [text],
	});

	return Array.isArray(res[0]) ? res[0] : res;
}

async function retrieveContext(questionEmbedding) {
	const collection = await chroma.getCollection({
		name: "story_docs",
	});

	const results = await collection.query({
		queryEmbeddings: [questionEmbedding],
		nResults: 20,
	});

	return results.documents[0].join("\n");
}

async function askGroq(question, context) {
	const completion = await groq.chat.completions.create({
		model: "groq/compound",
		messages: [
			{
				role: "system",
				content:
					"Answer ONLY using the context. If not found, say: 'Not in the story.'",
			},
			{
				role: "user",
				content: `Context:\n${context}\n\nQuestion: ${question}`,
			},
		],
	});

	return completion.choices[0].message.content;
}

async function askQuestion(question) {
	const qEmbed = await embedQuestion(question);
	const context = await retrieveContext(qEmbed);
	const answer = await askGroq(question, context);

	return { question, answer };
}

module.exports = askQuestion;
