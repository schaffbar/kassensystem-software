package de.schaffbar.core_pos.shared.web;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Checks every response body of the portal API against the Bean Validation annotations of its {@code …ApiDto} before
 * it is written, so a response that breaks the contract with the portal is found in the backend log instead of as a
 * rejected zod schema in the portal. A violation is a bug or broken data: an {@link IllegalStateException}, which
 * {@link ApiExceptionHandler} answers with {@code 500} and logs with endpoint, field and value – never a
 * {@code ConstraintViolationException} or {@code IllegalArgumentException}, which it answers with {@code 400}.
 */
@RequiredArgsConstructor
// the same packages as ApiExceptionHandler – both lists stay equal: only the portal API, the device endpoints
// (web/device/) answer the firmware in their own format
@RestControllerAdvice(basePackages = {"de.schaffbar.core_pos.domain", "de.schaffbar.core_pos.web.dashboard"})
public class ApiResponseValidationAdvice implements ResponseBodyAdvice<Object> {

    private final @NonNull Validator validator;

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType selectedContentType,
            Class<? extends HttpMessageConverter<?>> selectedConverterType, ServerHttpRequest request, ServerHttpResponse response) {
        List<String> violations = validate(body);
        if (!violations.isEmpty()) {
            throw new IllegalStateException("Response of %s %s breaks its contract: %s".formatted( //
                    request.getMethod(), request.getURI().getPath(), String.join("; ", violations)));
        }

        return body;
    }

    // ------------------------------------------------------------------------
    // helper

    private static List<String> describe(String prefix, Collection<? extends ConstraintViolation<?>> violations) {
        return violations.stream() //
                .map(violation -> "%s%s %s (value: %s)".formatted( //
                        prefix, violation.getPropertyPath(), violation.getMessage(), describeValue(violation.getInvalidValue()))) //
                .sorted(Comparator.naturalOrder()) //
                .toList();
    }

    private static String describeValue(Object value) {
        return value instanceof CharSequence text ? "'" + text + "'" : String.valueOf(value);
    }

    // a body without content (no open session) passes; Bean Validation does not cascade into a top-level collection,
    // so each element is validated with its index in the path
    private List<String> validate(Object body) {
        if (body == null) {
            return List.of();
        }

        if (!(body instanceof Collection<?> elements)) {
            return describe("", this.validator.validate(body));
        }

        List<String> violations = new ArrayList<>();
        int index = 0;
        for (Object element : elements) {
            String prefix = "[" + index + "]";
            if (element == null) {
                violations.add(prefix + " must not be null");
            }
            else {
                violations.addAll(describe(prefix + ".", this.validator.validate(element)));
            }
            index++;
        }

        return violations;
    }

}
