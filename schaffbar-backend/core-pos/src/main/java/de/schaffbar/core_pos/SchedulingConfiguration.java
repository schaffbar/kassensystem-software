package de.schaffbar.core_pos;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

// runs the jobs in job/ (@Scheduled)
@Configuration
@EnableScheduling
public class SchedulingConfiguration {}
