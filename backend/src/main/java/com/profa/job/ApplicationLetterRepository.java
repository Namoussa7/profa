package com.profa.job;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface ApplicationLetterRepository extends JpaRepository<ApplicationLetter, UUID> {}
