package com.profa.job;

import jakarta.persistence.*;
import java.util.UUID;

/** PDF cover letter of an application, kept apart so listing applications never loads file contents. */
@Entity
@Table(name = "application_letters")
public class ApplicationLetter {
    @Id UUID applicationId;
    @Column(nullable = false) byte[] data;

    public ApplicationLetter() {}

    public ApplicationLetter(UUID applicationId, byte[] data) {
        this.applicationId = applicationId;
        this.data = data;
    }

    public UUID getApplicationId(){return applicationId;}
    public byte[] getData(){return data;} public void setData(byte[] v){data=v;}
}
