import express from "express";
import { askMatchAI } from "../services/askAIService.js";

const router = express.Router();

router.post("/:id/ask", async (req, res) => {
  try {
    const matchId = req.params.id;
    const { question } = req.body ?? {};

    // Validate question
    if (
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        message: "Please enter a question."
      });
    }

    if (question.trim().length > 300) {
      return res.status(400).json({
        message: "Question must not exceed 300 characters."
      });
    }

    const result = await askMatchAI(
      matchId,
      question.trim()
    );

    if (!result) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("Ask AI error:", error.message);

    if (error.status === 429) {
      return res.status(429).json({
        message:
          "AI is currently busy. Please try again shortly."
      });
    }

    return res.status(503).json({
      message:
        "AI assistant is temporarily unavailable."
    });
  }
});

export default router;