import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getSkill } from "../api/contentApi";
import progressApi from "../api/progressApi";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { filterQuizItem } from "../utils/contentPageFilter";
import "./QuizPage.css";

const listOf = (value) => (Array.isArray(value) ? value : []);

const itemIdOf = (item) =>
  item?.item_id || item?.quiz_id || item?.id || item?.quizId;

const findQuiz = (skill, itemId) => {
  const skillLevelQuiz = skill?.quiz || skill?.final_quiz || skill?.skill?.quiz || skill?.skill?.final_quiz;
  if (skillLevelQuiz && itemIdOf(skillLevelQuiz) === itemId) {
    return skillLevelQuiz;
  }
  const objectives = listOf(skill?.objectives);
  return objectives
    .flatMap((objective) => listOf(objective?.items || objective?.learning_items))
    .find((item) => itemIdOf(item) === itemId && ["quiz", "assessment"].includes(item?.type || item?.item_type));
};

const answerOf = (question) =>
  question?.answer ?? question?.correct_answer ?? question?.correctAnswer;

function QuizPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const skillId = searchParams.get("skill") || location.state?.skillId;
  const itemId = searchParams.get("item") || itemIdOf(location.state?.quiz);
  const [quiz, setQuiz] = useState(() => filterQuizItem(location.state?.quiz || null));
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(!quiz && Boolean(skillId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (quiz || !skillId) return;

    let cancelled = false;
    async function loadQuiz() {
      try {
        const skill = await getSkill(skillId);
        const item = filterQuizItem(findQuiz(skill, itemId));
        if (!item) throw new Error(t("quiz.notFound"));
        if (!cancelled) setQuiz(item);
      } catch (loadError) {
        if (!cancelled) setError(loadError.message || t("quiz.loadError"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadQuiz();
    return () => {
      cancelled = true;
    };
  }, [itemId, quiz, skillId]);

  const questions = useMemo(() => listOf(quiz?.questions), [quiz]);
  const quizId = itemIdOf(quiz) || itemId;
  const passingScore = Number.isFinite(result?.passingScore)
    ? result.passingScore
    : Number.isFinite(quiz?.passing_score)
      ? quiz.passing_score
      : 80;
  const missingActivity = result?.missingCompletionItems?.find(
    (item) => ["activity", "practice"].includes(item.type),
  );

  const selectAnswer = (questionIndex, answer) => {
    setAnswers((current) => ({ ...current, [questionIndex]: answer }));
  };

  const submitQuiz = async (event) => {
    event.preventDefault();
    if (!questions.length || submitting) return;

    setError("");

    if (!skillId || !quizId) {
      setError(t("quiz.missingIds"));
      return;
    }

    const submissionAnswers = questions.reduce((acc, question, index) => {
      const key = question?.question_id || String(index);
      if (answers[index] !== undefined) {
        acc[key] = answers[index];
      }
      return acc;
    }, {});

    try {
      setSubmitting(true);
      const saved = await progressApi.completeItem(
        skillId,
        quizId,
        "quiz",
        "skills_page",
        { answers: submissionAnswers },
        undefined,
        { completionItem: quiz },
      );
      const serverScore = saved.quiz_score ?? saved.score ?? 0;
      const serverCorrect = saved.quiz_correct ?? 0;
      const serverTotal = saved.quiz_total ?? questions.length;
      setResult({
        correct: serverCorrect,
        total: serverTotal,
        score: serverScore,
        passingScore: saved.passing_score ?? passingScore,
        completed: saved.quiz_passed === true,
        skillCompleted: saved.skill_completed === true,
        isSkillQuiz: Boolean(saved.final_quiz),
        objectiveCompleted: saved.objective_completed === true,
        completedObjective: saved.completed_objective,
        nextObjective: saved.next_incomplete_objective,
        missingConditions: saved.missing_completion_conditions || [],
        missingCompletionItems: saved.missing_completion_items || [],
      });
    } catch (submitError) {
      setError(submitError?.data?.error || submitError.message || t("quiz.saveError"));
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setAnswers({});
    setResult(null);
    setError("");
  };

  if (loading) return <main className="quiz-page quiz-page--state"><div className="quiz-skeleton" aria-label={t("quiz.loading")} /><LoadingSpinner label={t("quiz.loading")} /></main>;
  if (error && !quiz) return <main className="quiz-page quiz-page--state"><p role="alert">{error}</p><Link to="/content">{t("quiz.backToContent")}</Link></main>;
  if (!quiz) return <main className="quiz-page quiz-page--state"><p role="alert">{t("quiz.unavailable")}</p><Link to="/content">{t("quiz.backToContent")}</Link></main>;

  return (
    <main className="quiz-page max-w-3xl mx-auto">
      <header className="quiz-page__header mb-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
          <Link to={skillId ? `/content?skill=${encodeURIComponent(skillId)}` : "/content"} className="text-indigo-600 hover:underline">
            ← {t("quiz.backToContent")}
          </Link>
          <span aria-hidden="true" className="text-gray-400">/</span>
          <span aria-current="page" className="text-gray-600 font-medium">{quiz.title || "Quiz"}</span>
        </nav>
        <h1 className="text-2xl font-bold mt-4">{quiz.title || "Quiz"}</h1>
        {quiz.description || quiz.content ? <p className="mt-2 text-gray-600">{quiz.description || quiz.content}</p> : null}
      </header>

      {error && <p className="mt-4 text-red-600" role="alert">{error}</p>}

      {result && (
        <div
          className={`quiz-result mt-6 rounded-xl border p-4 ${
            result.completed
              ? "border-emerald-200 bg-emerald-50/70"
              : result.score < passingScore
                ? "border-red-200 bg-red-50/70"
                : "border-amber-200 bg-amber-50/70"
          }`}
          role="status"
        >
          <strong>{t("quiz.scoreLabel", { score: result.score, correct: result.correct, total: result.total })}</strong>
          {result.completed
            ? result.skillCompleted || result.isSkillQuiz
              ? (
                <div className="mt-1 text-emerald-800">
                  <p>
                    {result.skillCompleted
                      ? t("quiz.skillCompletedMsg")
                      : t("quiz.skillUpdatedMsg")}
                  </p>
                </div>
              )
              : result.objectiveCompleted
              ? (
                <div className="mt-1 text-emerald-800">
                  <p>{t("quiz.objectiveCompletedMsg", { title: result.completedObjective?.title || t("quiz.learningObjectiveFallback") })}</p>
                  {result.nextObjective?.title
                    ? <p className="mt-1">{t("quiz.nextObjectiveMsg", { title: result.nextObjective.title })}</p>
                    : <p className="mt-1">{t("quiz.noRemainingObjectives")}</p>}
                </div>
              )
              : (
                  <p className="mt-1 text-amber-800">
                    {missingActivity?.title
                      ? t("quiz.needActivityWithTitle", { title: missingActivity.title })
                      : t("quiz.needActivityGeneric")}
                  </p>
                )
            : result.score < passingScore
              ? <p className="text-red-700 mt-1">{t("quiz.attemptSavedNeedScore", { passing: passingScore })}</p>
              : null}

          {questions.length > 0 && (
            <div className="mt-4 space-y-2.5 border-t border-black/10 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-700">Question Review</p>
              {questions.map((question, index) => {
                const userAnswer = answers[index];
                const expectedAnswer = answerOf(question);
                const hasExpected = expectedAnswer !== undefined && expectedAnswer !== null && String(expectedAnswer).trim() !== "";
                const isCorrect = hasExpected
                  && String(userAnswer ?? "").trim().toLowerCase() === String(expectedAnswer).trim().toLowerCase();
                return (
                  <div
                    key={question.question_id || index}
                    className={`rounded-lg border p-3 text-sm ${
                      !hasExpected
                        ? "border-gray-200 bg-white/80"
                        : isCorrect
                          ? "border-emerald-200 bg-white/90"
                          : "border-red-200 bg-white/90"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-gray-900">{index + 1}. {question.question}</p>
                      {hasExpected && (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                          }`}
                        >
                          {isCorrect ? "Correct" : "Incorrect"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-gray-700">
                      Your answer: <span className="font-medium">{userAnswer ?? "—"}</span>
                    </p>
                    {hasExpected && !isCorrect && (
                      <p className="mt-0.5 text-xs text-emerald-800">
                        Correct answer: <span className="font-medium">{String(expectedAnswer)}</span>
                      </p>
                    )}
                    {question.explanation && (
                      <p className="mt-1 text-xs text-gray-600">{question.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!result?.completed && questions.length > 0 && (
        <form onSubmit={submitQuiz} className="mt-6 space-y-6">
          {questions.map((question, index) => (
            <fieldset key={question.question_id || index} className="quiz-question rounded-xl border p-4">
              <legend className="font-semibold">{index + 1}. {question.question}</legend>
              <div className="mt-3 space-y-2">
                {listOf(question.options).map((option) => (
                  <label key={option} className="flex gap-2 items-center">
                    <input
                      type="radio"
                      name={`question-${index}`}
                      value={option}
                      checked={answers[index] === option}
                      onChange={() => selectAnswer(index, option)}
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" disabled={submitting || questions.some((_, index) => answers[index] === undefined)} className="px-4 py-2 rounded-lg bg-indigo-600 text-white disabled:opacity-50">
            {submitting ? t("common.saving") : t("quiz.submitQuiz")}
          </button>
        </form>
      )}

      {questions.length === 0 && (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800" role="status">
          {t("quiz.noQuestions")}
        </p>
      )}

      {result && !result.completed && result.score < passingScore && (
        <button type="button" onClick={retry} className="mt-4 px-4 py-2 rounded-lg border">
          {t("quiz.retryQuiz")}
        </button>
      )}
    </main>
  );
}

export default QuizPage;
