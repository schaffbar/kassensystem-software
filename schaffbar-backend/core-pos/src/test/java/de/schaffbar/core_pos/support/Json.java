package de.schaffbar.core_pos.support;

import java.nio.charset.StandardCharsets;

import com.jayway.jsonpath.JsonPath;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;

@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class Json {

    // as Boot configures it (JacksonAutoConfiguration, application.yml sets no spring.jackson.*): the Jackson 3
    // defaults – Java time built in, dates as ISO strings, unknown fields ignored – and the mixin that writes the
    // properties of a ProblemDetail (code, resource) at the top level
    private static final JsonMapper MAPPER = JsonMapper.builder() //
            .addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class) //
            .build();

    // for a standalone MockMvc, so a controller test sees the JSON of the running backend
    public static JacksonJsonHttpMessageConverter messageConverter() {
        return new JacksonJsonHttpMessageConverter(MAPPER);
    }

    // a field of a JSON response as text, for values a test builds its expectation from
    public static String read(MvcTestResult result, String path) {
        String body = new String(result.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);

        return JsonPath.read(body, path).toString();
    }

    public static String write(Object body) {
        return MAPPER.writeValueAsString(body);
    }

}
