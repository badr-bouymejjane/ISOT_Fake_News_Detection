
import pytest

from backend.services.research_lab import (
    remove_source_markers,
    lowercase_text,
    remove_punctuation,
    normalize_whitespace,
    split_sentences,
    shuffle_sentences,
    calculate_text_statistics,
    transform_article,
    get_transformations,
)


def test_remove_reuters_dateline():

    text = (
        "WASHINGTON (Reuters) - "
        "The government announced a policy."
    )

    assert remove_source_markers(text) == (
        "The government announced a policy."
    )


def test_remove_reuters_attribution():

    text = "The report was published (Reuters)."

    result = remove_source_markers(text)

    assert "(Reuters)" not in result


def test_preserve_unrelated_source_text():

    text = "Reuters published a report."

    assert remove_source_markers(text) == text


def test_text_without_source_marker():

    text = "The government announced a policy."

    assert remove_source_markers(text) == text


def test_lowercase():

    assert lowercase_text(
        "BREAKING NEWS"
    ) == "breaking news"


def test_remove_punctuation():

    assert remove_punctuation(
        "Hello, world!"
    ) == "Hello world"


def test_preserve_apostrophes():

    assert remove_punctuation(
        "It's important!"
    ) == "It's important"


def test_preserve_hyphens():

    assert remove_punctuation(
        "Long-term policy."
    ) == "Long-term policy"


def test_normalize_whitespace():

    assert normalize_whitespace(
        "Hello   world.\n\nNew sentence."
    ) == "Hello world. New sentence."


def test_sentence_splitting():

    text = "First sentence. Second sentence!"

    assert split_sentences(text) == [
        "First sentence.",
        "Second sentence!",
    ]


def test_shuffle_is_reproducible():

    text = "First. Second. Third. Fourth."

    first = shuffle_sentences(
        text,
        seed=42,
    )

    second = shuffle_sentences(
        text,
        seed=42,
    )

    assert first == second


def test_shuffle_preserves_sentences():

    text = "First. Second. Third. Fourth."

    result = shuffle_sentences(
        text,
        seed=42,
    )

    assert sorted(
        split_sentences(result)
    ) == sorted(
        split_sentences(text)
    )


def test_shuffle_single_sentence():

    text = "Only one sentence."

    assert shuffle_sentences(text) == text


def test_text_statistics():

    result = calculate_text_statistics(
        "Hello world."
    )

    assert result == {
        "characters": 12,
        "words": 2,
        "sentences": 1,
    }


@pytest.mark.parametrize(
    "transformation",
    [
        "remove_source",
        "lowercase",
        "remove_punctuation",
        "normalize_whitespace",
        "shuffle_sentences",
    ],
)
def test_all_transformations(transformation):

    text = (
        "WASHINGTON (Reuters) - "
        "BREAKING NEWS!  Second sentence."
    )

    result = transform_article(
        text,
        transformation,
    )

    assert result["originalText"] == text

    assert result["transformation"] == (
        transformation
    )

    assert result["transformedText"]


def test_change_detected():

    result = transform_article(
        "HELLO WORLD",
        "lowercase",
    )

    assert result["changed"] is True


def test_no_change_detected():

    result = transform_article(
        "hello world",
        "lowercase",
    )

    assert result["changed"] is False


def test_word_difference():

    result = transform_article(
        "WASHINGTON (Reuters) - Hello world.",
        "remove_source",
    )

    assert result["wordDifference"] == -3


def test_reject_empty_text():

    with pytest.raises(ValueError):

        transform_article(
            "",
            "lowercase",
        )


def test_reject_whitespace_only():

    with pytest.raises(ValueError):

        transform_article(
            "   ",
            "lowercase",
        )


def test_reject_invalid_transformation():

    with pytest.raises(ValueError):

        transform_article(
            "Test article.",
            "unknown",
        )


def test_reject_oversized_text():

    with pytest.raises(ValueError):

        transform_article(
            "a" * 100001,
            "lowercase",
        )


def test_reject_non_string():

    with pytest.raises(ValueError):

        transform_article(
            None,
            "lowercase",
        )


def test_reject_empty_transformation_result():

    with pytest.raises(ValueError):

        transform_article(
            "!!!",
            "remove_punctuation",
        )


def test_seed_preserved():

    result = transform_article(
        "First. Second. Third.",
        "shuffle_sentences",
        seed=123,
    )

    assert result["seed"] == 123


def test_seed_not_used_for_lowercase():

    result = transform_article(
        "HELLO",
        "lowercase",
    )

    assert result["seed"] is None


def test_available_transformations():

    transformations = get_transformations()

    assert len(transformations) == 5

    assert {
        item["id"]
        for item in transformations
    } == {
        "remove_source",
        "lowercase",
        "remove_punctuation",
        "normalize_whitespace",
        "shuffle_sentences",
    }
