const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({
	path: path.resolve(__dirname, "../.env"),
});

const PDF = require("pdf-parse");
const fs = require("node:fs/promises");
const { CloudClient } = require("chromadb");
const Groq = require("groq-sdk");
const { HfInference } = require("@huggingface/inference");

const {
	CHROMO_DB_API,
	CHROMO_DB_TENANT,
	CHROMO_DB_NAME,
	GROQ_API_KEY,
	HUGGING_FACE_TOKEN,
	MODEL_ID,
} = process.env;

const groq = new Groq({ apiKey: GROQ_API_KEY });
const hf = new HfInference(HUGGING_FACE_TOKEN, {
	provider: "hf-inference-api",
});
const client = new CloudClient({
	apiKey: CHROMO_DB_API,
	tenant: CHROMO_DB_TENANT,
	database: CHROMO_DB_NAME,
});

const filePath = path.join(__dirname, "../docs/story.pdf");

async function loadPDF() {
	const buffer = await fs.readFile(filePath);
	const data = await PDF(buffer);
	return data.text.trim();
}

function createChunks(text, size = 500) {
	const chunks = [];
	for (let i = 0; i < text.length; i += size) {
		chunks.push(text.slice(i, i + size));
	}
	return chunks;
}

async function createEmbeddings(textArray) {
	const res = await hf.featureExtraction({
		model: MODEL_ID,
		inputs: textArray,
	});

	return res.map((row) => (Array.isArray(row[0]) ? row[0] : row));
}

async function embedChunks(chunks) {
	const collection = await client.getOrCreateCollection({
		name: "story_docs",
		metadata: { source: "story.pdf" },
	});

	const embeddings = await createEmbeddings(chunks);

	await collection.add({
		ids: chunks.map((_, i) => `chunk-${i}`),
		embeddings,
		metadatas: chunks.map((c, i) => ({ chunkIndex: i })),
		documents: chunks,
	});
}

async function runPipeline() {
	try {
		const text = await loadPDF();
		const chunks = createChunks(text, 1000);
		await embedChunks(chunks);
		console.log("Pipeline completed.");
	} catch (error) {
		console.error("Pipeline error:", error.message);
	}
}

runPipeline();
