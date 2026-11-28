package de.schaffbar.core_pos;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CorePosApplication {

    public static void main(String[] args) {
        SpringApplication.run(CorePosApplication.class, args);
    }

}
