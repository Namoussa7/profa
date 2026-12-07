package com.profa.common;

import java.util.regex.Pattern;

/**
 * Keeps contact details out of text that users write to each other (messages, requests,
 * applications, reviews, public profiles), so that everybody goes through KalanLink.
 * Phone numbers (8 digits or more, with spaces, dots or dashes), e-mail addresses and
 * WhatsApp/Telegram links are replaced by a neutral marker.
 */
public final class ContactFilter {

    public static final String MASK = "[coordonnées masquées]";

    private static final Pattern EMAIL = Pattern.compile(
            "[\\p{L}0-9._%+-]+\\s?(@|\\(at\\)|\\[at\\])\\s?[\\p{L}0-9-]+(\\.[\\p{L}]{2,})+",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern LINK = Pattern.compile(
            "(https?://)?(www\\.)?(wa\\.me|api\\.whatsapp\\.com|chat\\.whatsapp\\.com|t\\.me)/\\S*",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern PHONE = Pattern.compile(
            "(?<![\\p{L}0-9])(\\+|00)?\\d(?:[\\s.\\-]*\\d){7,}(?![\\p{L}0-9])");

    private ContactFilter() {}

    public static String clean(String text) {
        if (text == null || text.isEmpty()) return text;
        String out = LINK.matcher(text).replaceAll(MASK);
        out = EMAIL.matcher(out).replaceAll(MASK);
        return PHONE.matcher(out).replaceAll(MASK);
    }
}
